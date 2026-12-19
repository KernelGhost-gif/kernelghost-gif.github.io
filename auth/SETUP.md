# Direct GitHub and Google OAuth

The static site is hosted on GitHub Pages. OAuth is handled by the Cloudflare Worker in `auth-worker/`; provider secrets never enter the Pages repository or browser JavaScript.

This provides website identity (provider, name, username and email when available). It does not provide cloud profile storage or cross-device note sync. The encrypted vault on `account.html` remains a separate browser-local feature.

## 1. Create a Cloudflare API token

In Cloudflare Dashboard → Manage Account → Account API Tokens, create a token using the **Edit Cloudflare Workers** template and scope it to the account that will host the Worker. Copy the account ID from the Cloudflare account overview.

The token is used by GitHub Actions to deploy the Worker and provision its encrypted secrets. See [Cloudflare's GitHub Actions guide](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).

## 2. Add the first three GitHub Actions secrets

Open [Repository Actions secrets](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/settings/secrets/actions) and add:

| Secret name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `SESSION_SECRET` | At least 32 random bytes, Base64URL encoded |

Generate `SESSION_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Do not commit or send these values in chat.

## 3. Run the first deployment

Open [Deploy OAuth Worker](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/actions/workflows/deploy-oauth-worker.yml), select **Run workflow** on `main`.

The workflow will:
1. Deploy `auth-worker/` to Cloudflare.
2. Store the session signing key as an encrypted Cloudflare Worker secret.
3. Read the deployed Worker URL from Wrangler.
4. Update `auth-config.js` automatically.
5. Trigger GitHub Pages deployment.

The first run intentionally does not require provider credentials. Its summary shows the exact Worker URL. It will look like:

```
https://kernelghost-oauth.<your-workers-subdomain>.workers.dev
```

Keep that URL. It is also the base URL for the provider callback URLs below.

## 4. Create the GitHub OAuth App

Open [GitHub Developer Settings](https://github.com/settings/developers) and create an OAuth App.

- Application name: `KernelGhost Website`
- Homepage URL: `https://kernelghost-gif.github.io/`
- Authorization callback URL: `https://kernelghost-oauth.<your-workers-subdomain>.workers.dev/auth/github/callback`

Replace the example hostname with the exact Worker URL shown in the first Actions run.

Copy the Client ID and generate a Client Secret.

## 5. Create the Google OAuth client

In [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials), create an OAuth Client ID with application type **Web application**.

- Authorized redirect URI: `https://kernelghost-oauth.<your-workers-subdomain>.workers.dev/auth/google/callback`

Use the exact Worker hostname from the first Actions run. Configure the Google OAuth consent screen and add your own Google account as a test user while the app is in Testing mode.

Copy the Google Client ID and Client Secret.

## 6. Add the four provider secrets and rerun

Return to [Repository Actions secrets](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/settings/secrets/actions) and add:

| Secret name | Value |
|---|---|
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret |

Do not commit or send these values in chat.

Run [Deploy OAuth Worker](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/actions/workflows/deploy-oauth-worker.yml) again. The workflow detects that all four provider secrets are present, provisions them as encrypted Cloudflare Worker secrets, redeploys the Worker and triggers GitHub Pages deployment.

Future changes to `auth-worker/` deploy automatically on pushes to `main`.

## 7. Test sign-in

After the Worker and Pages deployments succeed, open [the account page](https://kernelghost-gif.github.io/account.html), test GitHub sign-in, sign out, and then test Google sign-in.

The Worker exposes a health endpoint at `https://<worker-host>/health`. It reports whether each provider and the session signing secret are configured, but never returns credential values.

## Security and session behaviour

- Authorization Code flow with PKCE (S256) is used for both providers.
- The Worker validates a signed, short-lived OAuth state cookie before exchanging a code.
- OAuth client secrets and provider access tokens stay on the Worker. Provider access tokens are discarded after fetching the basic profile.
- The Worker issues a signed website session lasting 8 hours by default. The browser stores it in `sessionStorage`, not a persistent cookie or localStorage; closing the tab clears it.
- Sign-out clears the current tab's website session. A copied bearer token remains valid until it expires, so keep the site free of cross-site scripting vulnerabilities.
- Only basic identity scopes are requested: GitHub `read:user user:email`; Google `openid email profile`. No repository permissions are requested.
- The Worker accepts browser API requests only from `https://kernelghost-gif.github.io`. Update `APP_ORIGIN` in `auth-worker/wrangler.toml` if the Pages origin changes.

The separate encrypted local vault still uses the Web Crypto API and browser storage. OAuth does not unlock that vault, and local vault data does not sync between devices.
