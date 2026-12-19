# Firebase Auth & Community Forum Setup

This site uses **Firebase Authentication** (GitHub + Google) and **Cloud Firestore** (Standard edition) directly from static GitHub Pages JavaScript — no server to host and free on the Firebase **Spark** plan.

The UI stays safely in setup mode until you paste your Firebase Web App config into `firebase-config.js`.

## 1. Create a Firebase project (free Spark tier)

1. Open [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `kernelghost-site`). Google Analytics is optional.
2. Open **Project settings → Your apps → Web (`</>`)**, register a web app (nickname: `kernelghost-web`), and copy the `firebaseConfig` object.
3. Paste those values into [`firebase-config.js`](firebase-config.js) (replacing each `REPLACE_WITH_...` value).
   - Note: Firebase web config values are **public identifiers**, not secret credentials. Security is enforced by `firestore.rules` and Authorized Domains.

## 2. Enable Google Sign-In

1. In Firebase Console, go to **Authentication → Get started**.
2. Go to **Sign-in method → Google → Enable**.
3. Pick a project support email and click **Save**.

## 3. Enable GitHub Sign-In

1. In Firebase Console, go to **Authentication → Sign-in method → GitHub → Enable**.
2. Copy the **Authorization callback URL** shown by Firebase. It looks like:
   ```text
   https://<your-project-id>.firebaseapp.com/__/auth/handler
   ```
3. Open [GitHub Developer Settings → OAuth Apps → New OAuth App](https://github.com/settings/developers):
   - **Application name:** `KernelGhost Site`
   - **Homepage URL:** `https://kernelghost-gif.github.io`
   - **Authorization callback URL:** paste the Firebase callback URL from step 2
4. Click **Register application**, copy the **Client ID**, generate a **Client secret**, paste both into the Firebase GitHub provider dialog, and click **Save**.

## 4. Authorize your domain

1. In Firebase Console, go to **Authentication → Settings → Authorized domains**.
2. Add `kernelghost-gif.github.io` (hostname only — no `https://` or trailing slash).
3. `localhost` is usually already authorized for local testing.

## 5. Create Cloud Firestore (Standard edition) & deploy rules

1. In Firebase Console, go to **Firestore Database → Create database**.
2. Choose **Standard edition**, pick a nearby location, and start in **Production mode** (locked down).
3. Open the **Rules** tab, replace the contents with [`firestore.rules`](firestore.rules), and click **Publish**.
4. Open the **Indexes** tab (or deploy via CLI below) and add the composite index from [`firestore.indexes.json`](firestore.indexes.json):
   - Collection ID: `forumPosts`
   - Fields: `category` **Ascending**, `createdAt` **Descending**
   - Query scope: **Collection**
   - *(Tip: if you forget this step, clicking any category filter on `forum.html` logs a direct one-click index creation link in your browser console.)*

### Optional: deploy rules & indexes via Firebase CLI

If you have Node.js installed locally:

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use <your-project-id>
npx -y firebase-tools@latest deploy --only firestore
```

## 6. Push & verify

Once `firebase-config.js` is updated and committed to `main`, GitHub Pages deploys automatically.

1. Open [Account](https://kernelghost-gif.github.io/account.html) and test **Continue with GitHub** and **Continue with Google**.
2. Open [Community Forum](https://kernelghost-gif.github.io/forum.html), create a post, edit it, post a reply, test category filtering, and delete your test post.
3. Confirm that signed-out visitors can read the forum but cannot post or reply.

## Privacy & security notes

- **No emails are stored in public forum documents.** Only `displayName`, `https://` avatar URL, provider badge (`github` / `google`), and server timestamps are written to Firestore.
- **Owner-only mutations.** `firestore.rules` enforces strict schema validation, length limits, immutable author/creation fields, and `authorUid == request.auth.uid` for edits and deletes.
- **Separate local vault.** The encrypted dev-notes vault on `account.html` remains browser-local (Web Crypto API) and is never uploaded to Firebase.
- **Optional moderation.** To allow your own account to delete any post/reply, sign in once, copy your UID from **Authentication → Users**, and add an `isModerator()` check in `firestore.rules` as noted in the header comment.
