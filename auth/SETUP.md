# Direct GitHub and Google OAuth

The static site is hosted on GitHub Pages. OAuth is handled by the Cloudflare Worker in `auth-worker/`; provider secrets never enter the Pages repository or browser JavaScript.

This provides website identity (provider, name, username and email when available). It does not provide cloud profile storage or cross-device note sync. The encrypted vault on `account.html` remains a separate browser-local feature.

## 1. Create OAuth provider applications

### GitHub

Create an OAuth App at [GitHub Developer Settings](https://github.com/settings/developers).

- Application name: `KernelGhost Website`
- Homepage URL: `https://kernelghost-gif.github.io/`
- Authorization callback URL: `https://kernelghost-oauth.<your-workers-subdomain>.workers.dev/auth/github/callback`

The exact Worker hostname is shown in the GitHub Actions deployment summary after the first successful deploy. For the first deployment, the callback host follows the Worker name (`kernelghost-oauth`) and your account's `workers.dev` subdomain. Create the app with that callback.

### Google

In [Google Cloud Credentials](https://console.cloud.google.com/apis/credentials), create an OAuth Client ID with application type **Web application**.

- Authorized redirect URI: `https://kernelghost-oauth.<your-workers-subdomain>.workers.dev/auth/google/callback`

Use the same Worker hostname. Configure the Google OAuth consent screen and add your own Google account as a test user while the app is in Testing mode.

The first Worker deployment must exist before you can confirm its exact callback hostname. You can create the OAuth apps now with the expected URL, then verify it against the Action's deployment summary.

## 2. Create a Cloudflare API token

In Cloudflare Dashboard → Manage Account → Account API Tokens, create a token using the **Edit Cloudflare Workers** template and scope it to the account containing the Worker. The token needs permission to deploy a Worker and manage its secrets. Copy the account ID from the Cloudflare account overview.

Cloudflare documents Wrangler CI authentication with an API token and account ID, and the Wrangler Action supports provisioning Worker secrets during deployment:
- [Cloudflare GitHub Actions deployment](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- [Cloudflare Wrangler Action](https://github.com/cloudflare/wrangler-action)

## 3. Add GitHub Actions repository secrets

Open [Repository Actions secrets](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/settings/secrets/actions) and add these seven repository secrets:

| Secret name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID |
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret |
| `SESSION_SECRET` | At least 32 random bytes, Base64URL encoded |

Generate `SESSION_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Do not commit or send these values in chat. GitHub Actions injects the provider credentials and signing key into the Wrangler Action, which stores them as encrypted Cloudflare Worker secrets. The Cloudflare API token and account ID are used only by the deployment workflow.

## 4. Deploy from GitHub Actions

Open [Actions](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/actions/workflows/deploy-oauth-worker.yml), select **Deploy OAuth Worker**, and choose **Run workflow** on `main`.

The workflow will:
1. Check that all seven repository secrets are present.
2. Deploy `auth-worker/` to Cloudflare.
3. Store the five OAuth/session values as Cloudflare Worker secrets.
4. Read the deployed Worker URL from Wrangler's deployment output.
5. Update `auth-config.js` automatically.
6. Trigger the GitHub Pages deployment so the live site uses the deployed Worker URL.

Future changes to `auth-worker/` deploy automatically on pushes to `main`.

## 5. Test sign-in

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
