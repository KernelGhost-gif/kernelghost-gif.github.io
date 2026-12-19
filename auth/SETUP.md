# Direct GitHub and Google OAuth

The static site is hosted on GitHub Pages. OAuth is handled by the Cloudflare Worker in `auth-worker/`; provider secrets never enter the Pages repository or browser JavaScript.

This setup provides website identity (provider, name, username and email when available). It does not provide cloud profile storage or cross-device note sync. The encrypted vault on `account.html` remains a separate browser-local feature.

## 1. Deploy the OAuth Worker

You need a Cloudflare account and Node.js/npm on your computer.

```bash
cd auth-worker
npx wrangler@latest deploy
```

The first deployment creates a Worker named `kernelghost-oauth`. Cloudflare displays its URL, usually:

```
https://kernelghost-oauth.<your-account-subdomain>.workers.dev
```

Keep this URL. Do not put any client secret in `auth-config.js`.

## 2. Create the GitHub OAuth App

Open [GitHub Developer Settings](https://github.com/settings/developers) and create an OAuth App.

- Application name: `KernelGhost Website`
- Homepage URL: `https://kernelghost-gif.github.io/`
- Authorization callback URL: `https://kernelghost-oauth.<your-account-subdomain>.workers.dev/auth/github/callback`

Replace the Worker hostname with the exact URL Cloudflare assigned. Copy the Client ID and generate a Client Secret.

## 3. Create the Google OAuth client

In [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials), create an OAuth Client ID with application type **Web application**.

- Authorized redirect URI: `https://kernelghost-oauth.<your-account-subdomain>.workers.dev/auth/google/callback`

Use the exact Worker hostname from Cloudflare. Configure the Google OAuth consent screen and add your own Google account as a test user while the app is in Testing mode. Copy the Client ID and Client Secret.

## 4. Store credentials as Cloudflare Worker secrets

From the `auth-worker/` directory, run each command and paste the value when prompted:

```bash
npx wrangler@latest secret put GITHUB_CLIENT_ID
npx wrangler@latest secret put GITHUB_CLIENT_SECRET
npx wrangler@latest secret put GOOGLE_CLIENT_ID
npx wrangler@latest secret put GOOGLE_CLIENT_SECRET
npx wrangler@latest secret put SESSION_SECRET
```

Generate a strong session-signing secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Use the generated value for `SESSION_SECRET`. Never commit it, put it in GitHub Pages, or send it in chat. After adding or changing secrets, Wrangler deploys a new Worker version.

## 5. Point the website at the Worker

Edit the root-level `auth-config.js` and set `apiBase` to the Worker URL, without a trailing slash:

```js
window.KG_AUTH_CONFIG = {
  apiBase: "https://kernelghost-oauth.<your-account-subdomain>.workers.dev"
};
```

Commit that change to `main`. GitHub Pages will publish the new configuration.

## 6. Verify the deployment

Open the Worker health endpoint:

```
https://kernelghost-oauth.<your-account-subdomain>.workers.dev/health
```

It should report `ok: true`, both provider flags as `true`, and `sessionSecretConfigured: true`.

Then open [the account page](https://kernelghost-gif.github.io/account.html), test GitHub sign-in, sign out, and test Google sign-in. After login, the account page should display the provider identity.

## Security and session behaviour

- Authorization Code flow with PKCE (S256) is used for both providers.
- The Worker validates a signed, short-lived OAuth state cookie before exchanging a code.
- OAuth client secrets and provider access tokens stay on the Worker. Provider access tokens are discarded after fetching the basic profile.
- The Worker issues a signed website session lasting 8 hours by default. The browser stores it in `sessionStorage`, not a persistent cookie or localStorage; closing the tab clears it.
- Sign-out clears the current tab's website session. A copied bearer token remains valid until it expires, so keep the site free of cross-site scripting vulnerabilities.
- Only basic identity scopes are requested: GitHub `read:user user:email`; Google `openid email profile`. No repository permissions are requested.
- The Worker accepts browser API requests only from `https://kernelghost-gif.github.io`. Update `APP_ORIGIN` in `wrangler.toml` if the Pages origin changes.

The separate encrypted local vault still uses the Web Crypto API and browser storage. OAuth does not unlock that vault, and local vault data does not sync between devices.
