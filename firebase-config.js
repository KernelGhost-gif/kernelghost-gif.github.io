/* ============================================================
   KernelGhost — Firebase Configuration
   Replace the placeholder values below with your Web App config
   from Firebase Console → Project settings → Your apps.
   See FIREBASE_SETUP.md for the full 5-minute walkthrough.

   Note: Firebase web config values are public identifiers (not
   secrets). Access control is enforced by firestore.rules and
   Firebase Authentication Authorized Domains.
   ============================================================ */

export const FIREBASE_CONFIG = {
  apiKey: 'REPLACE_WITH_API_KEY',
  authDomain: 'REPLACE_WITH_PROJECT_ID.firebaseapp.com',
  projectId: 'REPLACE_WITH_PROJECT_ID',
  storageBucket: 'REPLACE_WITH_PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'REPLACE_WITH_SENDER_ID',
  appId: 'REPLACE_WITH_APP_ID'
};

export const FORUM_CATEGORIES = Object.freeze([
  { id: 'general', label: 'General' },
  { id: 'systems', label: 'Systems' },
  { id: 'ai', label: 'AI' },
  { id: 'android', label: 'Android' },
  { id: 'showcase', label: 'Showcase' }
]);

export function isFirebaseConfigured() {
  return Object.values(FIREBASE_CONFIG).every(
    (v) => typeof v === 'string' && v.trim().length > 0 && !v.startsWith('REPLACE_WITH_')
  );
}
