# KernelGhost OAuth Worker

Cloudflare Worker backend for direct GitHub and Google OAuth.

From this directory:

1. Deploy with `npx wrangler@latest deploy`.
2. Set the five Worker secrets listed in [../auth/SETUP.md](../auth/SETUP.md).
3. Set the deployed Worker URL in the repository-root `auth-config.js`.

The Worker requests only read-only identity scopes. It does not store provider access tokens or maintain a database.
