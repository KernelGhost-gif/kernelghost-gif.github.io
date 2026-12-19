/* ============================================================
   KernelGhost — Zero-Knowledge Client-Side Crypto Vault
   Uses native browser Web Crypto API (zero external libraries):
   - PBKDF2-HMAC-SHA256 (310,000 iterations, 16-byte random salt)
   - HKDF-SHA256 domain-separated Auth Verifier & Vault Key
   - AES-256-GCM authenticated encryption (12-byte random IV)
   ============================================================ */

(function () {
  'use strict';

  const STORAGE_KEY = 'kg_encrypted_accounts_v2';
  const PBKDF2_ITERATIONS = 310000;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function bufToB64(buf) {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function randomBytes(len) {
    return crypto.getRandomValues(new Uint8Array(len));
  }

  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function ensureWebCrypto() {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Web Crypto API is unavailable. Please use HTTPS or localhost.');
    }
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }

  function normalizeUser(username) {
    return String(username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  }

  // Derive master bits via PBKDF2-HMAC-SHA256, then domain-separate
  // an AES-256-GCM encryption key and an independent auth verifier via HKDF.
  async function deriveKeys(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
    ensureWebCrypto();
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );

    const masterBits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
      baseKey,
      256
    );

    const hkdfKey = await crypto.subtle.importKey(
      'raw',
      masterBits,
      { name: 'HKDF' },
      false,
      ['deriveKey', 'deriveBits']
    );

    const aesKey = await crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: saltBytes, info: enc.encode('kg-vault-aes-256-gcm') },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );

    const verifierBits = await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: saltBytes, info: enc.encode('kg-auth-verifier') },
      hkdfKey,
      256
    );

    return { aesKey, verifierB64: bufToB64(verifierBits) };
  }

  async function encryptJson(aesKey, obj) {
    const iv = randomBytes(IV_BYTES);
    const plaintext = enc.encode(JSON.stringify(obj));
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      aesKey,
      plaintext
    );
    return { iv: bufToB64(iv), ct: bufToB64(ciphertext) };
  }

  async function decryptJson(aesKey, ivB64, ctB64) {
    const iv = b64ToBuf(ivB64);
    const ct = b64ToBuf(ctB64);
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      aesKey,
      ct
    );
    return JSON.parse(dec.decode(plaintext));
  }

  function estimatePasswordStrength(password) {
    const p = String(password || '');
    if (!p.length) return { score: 0, label: 'Empty', bits: 0 };
    let pool = 0;
    if (/[a-z]/.test(p)) pool += 26;
    if (/[A-Z]/.test(p)) pool += 26;
    if (/[0-9]/.test(p)) pool += 10;
    if (/[^a-zA-Z0-9]/.test(p)) pool += 33;
    const bits = Math.round(p.length * Math.log2(Math.max(pool, 1)));
    let score = 1;
    let label = 'Weak';
    if (bits >= 80) { score = 4; label = 'Strong'; }
    else if (bits >= 60) { score = 3; label = 'Good'; }
    else if (bits >= 40) { score = 2; label = 'Fair'; }
    return { score, label, bits };
  }

  const VaultAPI = {
    PBKDF2_ITERATIONS,
    normalizeUser,
    estimatePasswordStrength,

    listAccounts() {
      const store = loadStore();
      return Object.keys(store).sort().map(u => ({
        username: u,
        createdAt: store[u].createdAt,
        updatedAt: store[u].updatedAt,
        iterations: store[u].kdf?.iterations || PBKDF2_ITERATIONS
      }));
    },

    async register(usernameRaw, password, initialProfile = {}) {
      const username = normalizeUser(usernameRaw);
      if (username.length < 3) throw new Error('Username must be at least 3 characters (letters, numbers, . _ -).');
      if (String(password || '').length < 10) throw new Error('Use a strong passphrase of at least 10 characters.');

      const store = loadStore();
      if (store[username]) throw new Error(`Account "${username}" already exists on this device.`);

      const salt = randomBytes(SALT_BYTES);
      const { aesKey, verifierB64 } = await deriveKeys(password, salt, PBKDF2_ITERATIONS);
      const now = new Date().toISOString();

      const vaultData = {
        profile: {
          displayName: String(initialProfile.displayName || username).trim(),
          email: String(initialProfile.email || '').trim(),
          bio: String(initialProfile.bio || 'Systems builder & curiosity enthusiast.').trim(),
          role: 'Member'
        },
        notes: [
          {
            id: bufToB64(randomBytes(6)),
            title: 'Welcome to your encrypted vault',
            body: 'Everything here is encrypted client-side with AES-256-GCM before touching localStorage. Export a backup anytime from Security.',
            updatedAt: now
          }
        ]
      };

      const encrypted = await encryptJson(aesKey, vaultData);
      store[username] = {
        version: 2,
        cipher: 'AES-256-GCM',
        kdf: {
          name: 'PBKDF2-HMAC-SHA256',
          iterations: PBKDF2_ITERATIONS,
          salt: bufToB64(salt)
        },
        verifier: verifierB64,
        iv: encrypted.iv,
        ct: encrypted.ct,
        createdAt: now,
        updatedAt: now
      };
      saveStore(store);

      return { username, aesKey, vaultData, meta: store[username] };
    },

    async login(usernameRaw, password) {
      const username = normalizeUser(usernameRaw);
      const store = loadStore();
      const record = store[username];
      if (!record) throw new Error('Account not found on this device.');

      const salt = b64ToBuf(record.kdf.salt);
      const iterations = record.kdf.iterations || PBKDF2_ITERATIONS;
      const { aesKey, verifierB64 } = await deriveKeys(password, salt, iterations);

      if (!timingSafeEqual(verifierB64, record.verifier)) {
        throw new Error('Incorrect passphrase. Vault remains locked.');
      }

      const vaultData = await decryptJson(aesKey, record.iv, record.ct);
      return { username, aesKey, vaultData, meta: record };
    },

    async saveVault(username, aesKey, vaultData) {
      const store = loadStore();
      const record = store[username];
      if (!record) throw new Error('Account record missing.');

      const encrypted = await encryptJson(aesKey, vaultData);
      record.iv = encrypted.iv;
      record.ct = encrypted.ct;
      record.updatedAt = new Date().toISOString();
      store[username] = record;
      saveStore(store);
      return record;
    },

    async changePassword(username, oldPassword, newPassword) {
      if (String(newPassword || '').length < 10) {
        throw new Error('New passphrase must be at least 10 characters.');
      }
      const session = await this.login(username, oldPassword);
      const newSalt = randomBytes(SALT_BYTES);
      const { aesKey: newKey, verifierB64 } = await deriveKeys(newPassword, newSalt, PBKDF2_ITERATIONS);
      const encrypted = await encryptJson(newKey, session.vaultData);

      const store = loadStore();
      const now = new Date().toISOString();
      store[username] = {
        ...store[username],
        kdf: {
          name: 'PBKDF2-HMAC-SHA256',
          iterations: PBKDF2_ITERATIONS,
          salt: bufToB64(newSalt)
        },
        verifier: verifierB64,
        iv: encrypted.iv,
        ct: encrypted.ct,
        updatedAt: now
      };
      saveStore(store);
      return { username, aesKey: newKey, vaultData: session.vaultData, meta: store[username] };
    },

    deleteAccount(username) {
      const store = loadStore();
      delete store[username];
      saveStore(store);
    },

    exportEncryptedBackup(username) {
      const store = loadStore();
      const record = store[username];
      if (!record) throw new Error('Account not found.');
      return JSON.stringify({ format: 'kg-encrypted-vault-backup', username, record }, null, 2);
    },

    importEncryptedBackup(jsonText) {
      const parsed = JSON.parse(jsonText);
      if (parsed?.format !== 'kg-encrypted-vault-backup' || !parsed?.username || !parsed?.record?.ct || !parsed?.record?.kdf?.salt) {
        throw new Error('Invalid vault backup file.');
      }
      const username = normalizeUser(parsed.username);
      const store = loadStore();
      store[username] = parsed.record;
      saveStore(store);
      return username;
    }
  };

  window.KGVault = Object.freeze(VaultAPI);
})();
