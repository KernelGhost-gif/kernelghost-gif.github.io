# Supabase account setup

The account UI is in `account.html`. Social sign-in requires a Supabase project and OAuth provider credentials. This repository contains only a publishable-key placeholder; never commit a service-role/secret key or OAuth client secret.

## 1. Create a Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Open Project Settings → API (or API Keys); copy the project URL and **publishable** key.
3. Fill `supabase-config.js`:

```js
window.KG_SUPABASE_CONFIG = {
  url: "https://YOUR_PROJECT_REF.supabase.co",
  publishableKey: "sb_publishable_..."
};
```

The publishable key is intended for browser use when RLS is enabled. Do not use a `service_role` key.

## 2. Create the database

Open the Supabase SQL Editor and run `supabase/migrations/20261206130000_accounts.sql`. It creates:
- `profiles`: member display name and provider avatar.
- `member_drafts`: private notes belonging to one user.

Both tables have RLS enabled. Users can only read or modify rows where the row's user ID matches `auth.uid()`. A database trigger creates a profile for each new auth user.

## 3. Configure GitHub OAuth

1. In Supabase Authentication → Sign In / Providers → GitHub, copy the callback URL. It resembles `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
2. In GitHub Settings → Developer settings → OAuth Apps, create an OAuth App.
3. Set its homepage to `https://kernelghost-gif.github.io/` and its authorization callback URL to the Supabase callback copied above.
4. Copy the client ID and generate a client secret. Enter them in Supabase's GitHub provider settings and enable GitHub.

## 4. Configure Google OAuth

1. Create/select a Google Cloud project and configure Google Auth Platform consent.
2. Create an OAuth client ID for a Web application.
3. Add the Supabase callback URL to Authorized redirect URIs.
4. Enter the Google client ID and secret in Supabase Authentication → Sign In / Providers → Google and enable Google.

Provider client secrets stay in the Supabase dashboard, never in this repository.

## 5. Configure redirect allow-list

In Supabase Authentication → URL Configuration:
- Site URL: `https://kernelghost-gif.github.io`
- Redirect URL: `https://kernelghost-gif.github.io/**`
- For local testing, add your local static-server origin, for example `http://localhost:5500/**`.

The OAuth client redirects back to `account.html`.

## 6. Test

Open `https://kernelghost-gif.github.io/account.html`, sign in with each provider, save a private note, then sign in using a different account. The other account must not see the first user's notes.

## Password handling

This build uses social OAuth and does not request site passwords. Supabase Auth handles provider sessions. If password sign-in is added later, use Supabase Auth; it currently stores passwords using bcrypt with a random salt. Plain SHA-256 is not suitable for password storage.

## Scope

This account system supports GitHub/Google sign-in, member profiles and private notes. It does not grant visitors permission to publish public blog posts. Public posts remain owner-published through the separate GitHub Actions workflow.
