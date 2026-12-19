const encoder = new TextEncoder();
const decoder = new TextDecoder();
const STATE_COOKIE = "__Host-kg-oauth";
const SESSION_ISSUER = "kernelghost-auth";
const SESSION_AUDIENCE = "kernelghost-site";

function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlDecode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomToken(byteLength) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(byteLength)));
}

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

function equalBytes(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function signToken(payload, secret) {
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = base64UrlEncode(encoder.encode(JSON.stringify(payload)));
  const signingInput = header + "." + body;
  const signature = base64UrlEncode(await hmac(signingInput, secret));
  return signingInput + "." + signature;
}

async function verifyToken(token, secret) {
  if (typeof token !== "string" || token.length > 8192) throw new Error("invalid_token");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid_token");
  const header = JSON.parse(decoder.decode(base64UrlDecode(parts[0])));
  if (header.alg !== "HS256" || header.typ !== "JWT") throw new Error("invalid_token");
  const expected = await hmac(parts[0] + "." + parts[1], secret);
  const received = base64UrlDecode(parts[2]);
  if (!equalBytes(expected, received)) throw new Error("invalid_signature");
  const payload = JSON.parse(decoder.decode(base64UrlDecode(parts[1])));
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(payload.exp) || payload.exp <= now) throw new Error("expired_token");
  return payload;
}

function readCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() === name) return item.slice(separator + 1).trim();
  }
  return "";
}

function stateCookie(value, maxAge) {
  return STATE_COOKIE + "=" + value +
    "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax";
}

function clearStateCookie() {
  return STATE_COOKIE + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
}

function json(data, status, headers) {
  const outputHeaders = new Headers(headers || {});
  outputHeaders.set("Content-Type", "application/json; charset=utf-8");
  outputHeaders.set("Cache-Control", "no-store");
  outputHeaders.set("X-Content-Type-Options", "nosniff");
  outputHeaders.set("Referrer-Policy", "no-referrer");
  return new Response(JSON.stringify(data), { status: status || 200, headers: outputHeaders });
}

function appOrigin(env) {
  return String(env.APP_ORIGIN || "").replace(/\/+$/, "");
}

function sessionSecretReady(env) {
  return typeof env.SESSION_SECRET === "string" && env.SESSION_SECRET.length >= 32;
}

function finishAtSite(env, fragment, clearCookie) {
  const origin = appOrigin(env);
  if (!origin.startsWith("https://")) {
    return json({ error: "app_origin_must_be_https" }, 503);
  }
  const destination = new URL("/account.html", origin);
  destination.hash = new URLSearchParams(fragment).toString();
  const headers = new Headers({
    Location: destination.toString(),
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer"
  });
  if (clearCookie) headers.append("Set-Cookie", clearStateCookie());
  return new Response(null, { status: 302, headers });
}

function providerCredentials(provider, env) {
  if (provider === "github") {
    return { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET };
  }
  if (provider === "google") {
    return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
  }
  return null;
}

async function startOAuth(request, env, provider) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, { Allow: "GET" });
  const credentials = providerCredentials(provider, env);
  if (!credentials || !credentials.clientId || !credentials.clientSecret) {
    return finishAtSite(env, { kg_auth_error: provider + "_not_configured" }, false);
  }
  if (!sessionSecretReady(env)) return json({ error: "session_secret_not_configured_or_too_short" }, 503);

  const state = randomToken(32);
  const verifier = randomToken(32);
  const challenge = base64UrlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(verifier))));
  const now = Math.floor(Date.now() / 1000);
  const stateToken = await signToken({
    kind: "oauth_state",
    provider: provider,
    state: state,
    verifier: verifier,
    iat: now,
    exp: now + 600
  }, env.SESSION_SECRET);

  const callback = new URL("/auth/" + provider + "/callback", new URL(request.url).origin);
  const authorize = provider === "github"
    ? new URL("https://github.com/login/oauth/authorize")
    : new URL("https://accounts.google.com/o/oauth2/v2/auth");

  authorize.searchParams.set("client_id", credentials.clientId);
  authorize.searchParams.set("redirect_uri", callback.toString());
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");

  if (provider === "github") {
    authorize.searchParams.set("scope", "read:user user:email");
  } else {
    authorize.searchParams.set("scope", "openid email profile");
    authorize.searchParams.set("access_type", "online");
    authorize.searchParams.set("prompt", "select_account");
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorize.toString(),
      "Set-Cookie": stateCookie(stateToken, 600),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}

async function exchangeCode(provider, code, verifier, callback, env) {
  const credentials = providerCredentials(provider, env);
  const body = new URLSearchParams({
    client_id: credentials.clientId,
    client_secret: credentials.clientSecret,
    code: code,
    redirect_uri: callback,
    code_verifier: verifier
  });

  if (provider === "google") body.set("grant_type", "authorization_code");

  const endpoint = provider === "github"
    ? "https://github.com/login/oauth/access_token"
    : "https://oauth2.googleapis.com/token";

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json"
    },
    body: body.toString()
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("token_exchange_failed");
  }
  if (!response.ok || result.error || !result.access_token) {
    throw new Error("token_exchange_failed");
  }
  return result.access_token;
}

async function getGitHubUser(accessToken) {
  const headers = {
    Authorization: "Bearer " + accessToken,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "KernelGhost-Website-OAuth"
  };
  const response = await fetch("https://api.github.com/user", { headers: headers });
  if (!response.ok) throw new Error("github_profile_failed");
  const profile = await response.json();

  let email = profile.email || "";
  if (!email) {
    const emailResponse = await fetch("https://api.github.com/user/emails", { headers: headers });
    if (emailResponse.ok) {
      const emails = await emailResponse.json();
      const selected = Array.isArray(emails)
        ? (emails.find(item => item.primary && item.verified) || emails.find(item => item.verified))
        : null;
      if (selected) email = selected.email || "";
    }
  }

  return {
    id: String(profile.id),
    username: String(profile.login || ""),
    name: String(profile.name || profile.login || "GitHub member"),
    email: email,
    avatarUrl: String(profile.avatar_url || ""),
    profileUrl: String(profile.html_url || "")
  };
}

async function getGoogleUser(accessToken) {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: "Bearer " + accessToken, Accept: "application/json" }
  });
  if (!response.ok) throw new Error("google_profile_failed");
  const profile = await response.json();
  return {
    id: String(profile.sub || ""),
    username: "",
    name: String(profile.name || profile.email || "Google member"),
    email: profile.email_verified ? String(profile.email || "") : "",
    avatarUrl: String(profile.picture || ""),
    profileUrl: ""
  };
}

async function callbackOAuth(request, env, provider) {
  const stateCookieValue = readCookie(request, STATE_COOKIE);
  const clear = () => finishAtSite(env, { kg_auth_error: "oauth_failed" }, true);

  if (!sessionSecretReady(env) || !stateCookieValue) return finishAtSite(env, { kg_auth_error: "invalid_state" }, true);

  const url = new URL(request.url);
  const suppliedState = url.searchParams.get("state") || "";
  let statePayload;
  try {
    statePayload = await verifyToken(stateCookieValue, env.SESSION_SECRET);
  } catch {
    return finishAtSite(env, { kg_auth_error: "invalid_state" }, true);
  }

  const now = Math.floor(Date.now() / 1000);
  if (
    statePayload.kind !== "oauth_state" ||
    statePayload.provider !== provider ||
    !statePayload.state ||
    !suppliedState ||
    statePayload.state !== suppliedState ||
    !statePayload.verifier ||
    !Number.isFinite(statePayload.iat) ||
    statePayload.iat > now + 30 ||
    now - statePayload.iat > 600
  ) {
    return finishAtSite(env, { kg_auth_error: "invalid_state" }, true);
  }

  if (url.searchParams.has("error")) {
    return finishAtSite(env, {
      kg_auth_error: url.searchParams.get("error") === "access_denied" ? "access_denied" : "provider_error"
    }, true);
  }

  const code = url.searchParams.get("code");
  if (!code) return clear();

  try {
    const callback = new URL("/auth/" + provider + "/callback", url.origin).toString();
    const accessToken = await exchangeCode(provider, code, statePayload.verifier, callback, env);
    const user = provider === "github"
      ? await getGitHubUser(accessToken)
      : await getGoogleUser(accessToken);

    if (!user.id) throw new Error("provider_profile_missing_id");

    const issuedAt = Math.floor(Date.now() / 1000);
    const ttl = Math.min(86400, Math.max(900, Number(env.SESSION_TTL_SECONDS) || 28800));
    const sessionToken = await signToken({
      iss: SESSION_ISSUER,
      aud: SESSION_AUDIENCE,
      sub: provider + ":" + user.id,
      provider: provider,
      user: user,
      iat: issuedAt,
      exp: issuedAt + ttl
    }, env.SESSION_SECRET);

    return finishAtSite(env, { kg_auth_token: sessionToken }, true);
  } catch {
    return finishAtSite(env, { kg_auth_error: "provider_error" }, true);
  }
}

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": appOrigin(env),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin"
  };
}

async function getSession(request, env) {
  const allowedOrigin = appOrigin(env);
  const origin = request.headers.get("Origin") || "";
  if (!allowedOrigin || origin !== allowedOrigin) {
    return json({ error: "origin_not_allowed" }, 403);
  }

  const headers = corsHeaders(env);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: headers });
  }
  if (request.method !== "GET") {
    headers.Allow = "GET, OPTIONS";
    return json({ error: "method_not_allowed" }, 405, headers);
  }

  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !sessionSecretReady(env)) {
    return json({ error: "unauthorized" }, 401, headers);
  }

  try {
    const payload = await verifyToken(match[1], env.SESSION_SECRET);
    if (
      payload.iss !== SESSION_ISSUER ||
      payload.aud !== SESSION_AUDIENCE ||
      !payload.user ||
      !["github", "google"].includes(payload.provider)
    ) {
      throw new Error("invalid_session");
    }
    return json({ authenticated: true, user: payload.user, expiresAt: payload.exp }, 200, headers);
  } catch {
    return json({ error: "invalid_or_expired_session" }, 401, headers);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return json({
        ok: true,
        providers: {
          github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
          google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
        },
        sessionSecretConfigured: sessionSecretReady(env)
      });
    }

    if (url.pathname === "/api/me") return getSession(request, env);

    const route = url.pathname.match(/^\/auth\/(github|google)(\/callback)?$/);
    if (route) {
      const provider = route[1];
      return route[2]
        ? callbackOAuth(request, env, provider)
        : startOAuth(request, env, provider);
    }

    return json({ error: "not_found" }, 404);
  }
};
