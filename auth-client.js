/* ============================================================
   KernelGhost — Firebase Auth (GitHub & Google) + Forum Client
   Uses Firebase Modular JS SDK v13.5.1 via official CDN ESM.
   No build step required; runs directly on GitHub Pages.
   ============================================================ */

import { FIREBASE_CONFIG, FORUM_CATEGORIES, isFirebaseConfigured } from './firebase-config.js';

const SDK_BASE = 'https://www.gstatic.com/firebasejs/13.5.1';
const VALID_CATEGORIES = new Set(FORUM_CATEGORIES.map((c) => c.id));

let initPromise = null;
let sdkCache = null;

function sanitizePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function getProviderId(user) {
  const providerId = user?.providerData?.[0]?.providerId || '';
  if (providerId === 'github.com') return 'github';
  if (providerId === 'google.com') return 'google';
  return 'other';
}

export function getProviderLabel(provider) {
  if (provider === 'github') return 'GitHub';
  if (provider === 'google') return 'Google';
  return 'Member';
}

export function getAuthorPayload(user) {
  const provider = getProviderId(user);
  const rawName = (user?.displayName || user?.providerData?.[0]?.displayName || 'Community Member').trim();
  const authorName = rawName.slice(0, 80) || 'Community Member';
  return {
    authorUid: user.uid,
    authorName,
    authorPhoto: sanitizePhotoUrl(user.photoURL),
    authorProvider: provider
  };
}

export function formatAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in request is already open.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized yet. Add kernelghost-gif.github.io in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet in Firebase Console → Authentication → Sign-in method.';
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists using a different provider. Sign in with the provider you used first.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and try again.';
    case 'auth/web-storage-unsupported':
      return 'This browser is blocking the storage required for sign-in. Open the site in Chrome or another full browser, not an embedded in-app browser.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'This browser cannot complete popup sign-in. Retrying with the full-page Google sign-in flow is recommended.';
    case 'auth/invalid-api-key':
      return 'Firebase API key is invalid. Check firebase-config.js.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

export function formatFirestoreError(err) {
  const code = err?.code || '';
  if (code === 'permission-denied') {
    return 'Permission denied by Firestore rules. Verify firestore.rules is deployed and you are signed in.';
  }
  if (code === 'failed-precondition') {
    return 'A Firestore index is needed for this query. Open the browser console link to create it, or deploy firestore.indexes.json.';
  }
  if (code === 'unavailable') {
    return 'Firestore is temporarily unreachable. Check your connection and retry.';
  }
  return err?.message || 'Database error. Please try again.';
}

export async function initFirebase() {
  if (!isFirebaseConfigured()) {
    return { configured: false, app: null, auth: null, db: null };
  }
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-auth.js`),
      import(`${SDK_BASE}/firebase-firestore.js`)
    ]);

    sdkCache = { appMod, authMod, fsMod };

    const app = appMod.initializeApp(FIREBASE_CONFIG);
    const auth = authMod.getAuth(app);
    let db;
    try {
      // Keep the local write queue in IndexedDB so posts survive reloads while offline.
      db = fsMod.initializeFirestore(app, {
        localCache: fsMod.persistentLocalCache({
          tabManager: fsMod.persistentMultipleTabManager()
        })
      });
    } catch (cacheError) {
      // Older browsers or restricted storage environments can still use Firestore
      // with its default in-memory cache.
      console.warn('Persistent Firestore cache unavailable; using memory cache.', cacheError);
      db = fsMod.getFirestore(app);
    }

    return { configured: true, app, auth, db };
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export async function subscribeAuth(callback) {
  const ctx = await initFirebase();
  if (!ctx.configured) {
    callback(null, { configured: false });
    return () => {};
  }
  // Resolve redirect sign-in before subscribing so redirect failures reach the UI.
  try {
    await sdkCache.authMod.getRedirectResult(ctx.auth);
  } catch (error) {
    callback(null, { configured: true, error });
  }
  return sdkCache.authMod.onAuthStateChanged(ctx.auth, (user) => {
    callback(user, { configured: true });
  });
}

async function signInWithProvider(providerName) {
  const ctx = await initFirebase();
  if (!ctx.configured) {
    throw new Error('Firebase is not configured yet. Follow FIREBASE_SETUP.md and update firebase-config.js.');
  }
  const { authMod } = sdkCache;
  let provider;
  if (providerName === 'github') {
    provider = new authMod.GithubAuthProvider();
    provider.addScope('read:user');
  } else {
    provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
  }

  try {
    const result = await authMod.signInWithPopup(ctx.auth, provider);
    return result.user;
  } catch (err) {
    if (['auth/popup-blocked', 'auth/web-storage-unsupported', 'auth/operation-not-supported-in-this-environment'].includes(err?.code)) {
      await authMod.signInWithRedirect(ctx.auth, provider);
      return null;
    }
    throw err;
  }
}

export function signInWithGitHub() {
  return signInWithProvider('github');
}

export function signInWithGoogle() {
  return signInWithProvider('google');
}

export async function signOutUser() {
  const ctx = await initFirebase();
  if (!ctx.configured) return;
  await sdkCache.authMod.signOut(ctx.auth);
}

export async function subscribeForumPosts({ category = 'all', maxCount = 50 } = {}, onData, onError) {
  const ctx = await initFirebase();
  if (!ctx.configured) {
    onData([]);
    return () => {};
  }
  const { collection, query, where, orderBy, limit, onSnapshot } = sdkCache.fsMod;
  const colRef = collection(ctx.db, 'forumPosts');
  const constraints = [];
  if (category && category !== 'all' && VALID_CATEGORIES.has(category)) {
    constraints.push(where('category', '==', category));
  }
  constraints.push(orderBy('createdAt', 'desc'));
  constraints.push(limit(Math.min(Math.max(maxCount, 1), 100)));

  const q = query(colRef, ...constraints);
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const posts = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        hasPendingWrites: d.metadata.hasPendingWrites
      }));
      onData(posts);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createForumPost({ title, body, category }) {
  const ctx = await initFirebase();
  if (!ctx.configured) throw new Error('Firebase is not configured yet.');
  const user = ctx.auth.currentUser;
  if (!user) throw new Error('Please sign in with GitHub or Google to post.');

  const cleanTitle = String(title || '').trim();
  const cleanBody = String(body || '').trim();
  const cleanCategory = VALID_CATEGORIES.has(category) ? category : 'general';

  if (cleanTitle.length < 3 || cleanTitle.length > 120) {
    throw new Error('Title must be between 3 and 120 characters.');
  }
  if (cleanBody.length < 1 || cleanBody.length > 4000) {
    throw new Error('Post content must be between 1 and 4,000 characters.');
  }

  const { collection, doc, setDoc, serverTimestamp } = sdkCache.fsMod;
  const author = getAuthorPayload(user);
  const ref = doc(collection(ctx.db, 'forumPosts'));

  // setDoc applies the write to the local cache immediately. Its promise only
  // settles after the remote server acknowledges or rejects the write, so return
  // that promise separately instead of blocking the form on network availability.
  const committed = setDoc(ref, {
    title: cleanTitle,
    body: cleanBody,
    category: cleanCategory,
    ...author,
    createdAt: serverTimestamp()
  });

  return { id: ref.id, committed };
}

export async function updateForumPost(postId, { title, body, category }) {
  const ctx = await initFirebase();
  if (!ctx.configured) throw new Error('Firebase is not configured yet.');
  if (!ctx.auth.currentUser) throw new Error('Please sign in to edit your post.');

  const cleanTitle = String(title || '').trim();
  const cleanBody = String(body || '').trim();
  const cleanCategory = VALID_CATEGORIES.has(category) ? category : 'general';

  if (cleanTitle.length < 3 || cleanTitle.length > 120) {
    throw new Error('Title must be between 3 and 120 characters.');
  }
  if (cleanBody.length < 1 || cleanBody.length > 4000) {
    throw new Error('Post content must be between 1 and 4,000 characters.');
  }

  const { doc, updateDoc, serverTimestamp } = sdkCache.fsMod;
  await updateDoc(doc(ctx.db, 'forumPosts', postId), {
    title: cleanTitle,
    body: cleanBody,
    category: cleanCategory,
    updatedAt: serverTimestamp()
  });
}

export async function deleteForumPost(postId) {
  const ctx = await initFirebase();
  if (!ctx.configured) throw new Error('Firebase is not configured yet.');
  if (!ctx.auth.currentUser) throw new Error('Please sign in to delete your post.');

  const { doc, deleteDoc } = sdkCache.fsMod;
  await deleteDoc(doc(ctx.db, 'forumPosts', postId));
}

export async function subscribePostReplies(postId, onData, onError) {
  const ctx = await initFirebase();
  if (!ctx.configured) {
    onData([]);
    return () => {};
  }
  const { collection, query, orderBy, limit, onSnapshot } = sdkCache.fsMod;
  const q = query(
    collection(ctx.db, 'forumPosts', postId, 'replies'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function addForumReply(postId, body) {
  const ctx = await initFirebase();
  if (!ctx.configured) throw new Error('Firebase is not configured yet.');
  const user = ctx.auth.currentUser;
  if (!user) throw new Error('Please sign in with GitHub or Google to reply.');

  const cleanBody = String(body || '').trim();
  if (cleanBody.length < 1 || cleanBody.length > 1500) {
    throw new Error('Reply must be between 1 and 1,500 characters.');
  }

  const { collection, addDoc, serverTimestamp } = sdkCache.fsMod;
  const author = getAuthorPayload(user);
  const ref = await addDoc(collection(ctx.db, 'forumPosts', postId, 'replies'), {
    body: cleanBody,
    ...author,
    createdAt: serverTimestamp()
  });
  return ref.id;
}

export async function deleteForumReply(postId, replyId) {
  const ctx = await initFirebase();
  if (!ctx.configured) throw new Error('Firebase is not configured yet.');
  if (!ctx.auth.currentUser) throw new Error('Please sign in to delete your reply.');

  const { doc, deleteDoc } = sdkCache.fsMod;
  await deleteDoc(doc(ctx.db, 'forumPosts', postId, 'replies', replyId));
}

export { FORUM_CATEGORIES, isFirebaseConfigured, sanitizePhotoUrl };
