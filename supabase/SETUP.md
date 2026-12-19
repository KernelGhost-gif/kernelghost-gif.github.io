# Supabase account setup

The social sign-in controls on `account.html` use Supabase Auth. The project URL and browser-safe publishable key are intentionally left blank in `supabase-config.js`; the GitHub and Google OAuth applications must also be configured in their provider dashboards. A static GitHub Pages site cannot securely hold OAuth client secrets or exchange provider authorization codes on its own.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Open Project Settings → API (or API Keys).
3. Copy the project URL and **publishable** key.
4. Put those two public values in `supabase-config.js`:

```js
window.KG_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  publishableKey: "sb_publishable_..."
};
```

The publishable key is designed for browser use when Row Level Security (RLS) is enabled. It is not a service-role key. Never commit a `service_role` key, a secret API key, or an OAuth client secret.

## 2. Run the database migration

Open the Supabase SQL Editor and run `supabase/migrations/20261206130000_accounts.sql`. It creates:

- `profiles`: member display name and provider avatar.
- `member_drafts`: private notes belonging to one authenticated user.

Both tables have RLS enabled. Members can only access rows tied to their own `auth.uid()`. A database trigger creates a profile for each new auth user.

## 3. Configure GitHub sign-in

1. In Supabase Dashboard → Authentication → Sign In / Providers → GitHub, enable GitHub and copy the displayed callback URL. It looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
2. In GitHub → Settings → Developer settings → OAuth Apps, create an OAuth App.
3. Set **Homepage URL** to `https://kernelghost-gif.github.io/`.
4. Set **Authorization callback URL** to the exact Supabase callback URL from step 1.
5. Copy the GitHub OAuth App's client ID and generate a client secret.
6. Enter that client ID and client secret in the Supabase GitHub provider settings and save.

The GitHub client secret belongs only in Supabase. Do not add it to this repository or browser JavaScript.

## 4. Configure Google sign-in

1. In Google Cloud Console, select a project and configure Google Auth Platform / OAuth consent. Set the audience and test users as appropriate for your deployment.
2. Create an OAuth client ID with application type **Web application**.
3. Add the exact Supabase callback URL (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) to **Authorized redirect URIs**.
4. Copy the Google client ID and client secret into Supabase Dashboard → Authentication → Sign In / Providers → Google, then enable and save Google.

The Google client secret also belongs only in Supabase. If the Google consent screen remains in Testing mode, only accounts listed as test users can sign in.

## 5. Allow the website redirect in Supabase

Open Supabase Dashboard → Authentication → URL Configuration and set:

- **Site URL:** `https://kernelghost-gif.github.io/`
- **Additional Redirect URLs:** add `https://kernelghost-gif.github.io/account.html` (and optionally `https://kernelghost-gif.github.io/**` if other site routes will use OAuth).

For local testing, add the exact local callback page too, for example `http://localhost:5500/account.html`. The provider's callback URL in GitHub and Google remains the Supabase callback URL; the website URL is the post-authentication redirect.

## 6. Test both providers

1. Open `https://kernelghost-gif.github.io/account.html`.
2. Choose **Sign in with GitHub**, complete consent, and confirm that the page reports a connected website account.
3. Use **Sign out of website**, then repeat with Google.
4. Save a private note, sign out, and sign in with a different provider/account. The second account must not see the first account's notes.
5. Confirm the profile and notes tables have RLS enabled in Supabase.

The page restores the PKCE session after the provider redirects back to `account.html`. A successful social sign-in authenticates the website account; it does **not** unlock the separate encrypted local vault. The vault still needs its own local username and passphrase.

## Troubleshooting

- **Setup required:** check that both `url` and `publishableKey` in `supabase-config.js` are filled with values from the same Supabase project.
- **Provider is not enabled / unsupported provider:** enable that provider in Supabase Authentication → Providers.
- **Redirect URL not allowed:** add the exact `account.html` URL to Supabase's Additional Redirect URLs.
- **OAuth callback mismatch:** the GitHub/Google provider console must use the exact Supabase callback URL, not the GitHub Pages URL.
- **Google access blocked:** check the consent-screen publishing status and add the signing-in account as a test user while the app is in Testing.
- **Could not load Supabase client:** allow the jsDelivr ESM CDN used by `account.html`, or replace it with a locally bundled Supabase JS v2 build.

## Password handling and permissions

The application does not store provider passwords. Supabase Auth manages OAuth sessions. The public profile metadata returned by an OAuth provider is display information, not proof of site-owner privileges. Any owner-only publishing operation must enforce authorization on a trusted server or GitHub Actions workflow, never by trusting browser metadata.

## Scope

This account system supports GitHub/Google sign-in, member profiles, and private notes. It does not grant visitors permission to publish public blog posts. Public posts remain owner-published through the separate GitHub Actions workflow.
