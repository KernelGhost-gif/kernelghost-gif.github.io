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
  apiKey: 'AIzaSyAF5ygD7LfQc8xYFqx1CpCqwVexS5qTBBM',
  authDomain: 'kernelghost-site.firebaseapp.com',
  projectId: 'kernelghost-site',
  storageBucket: 'kernelghost-site.firebasestorage.app',
  messagingSenderId: '14982464887',
  appId: '1:14982464887:web:2061f8daece816a0614d72',
  measurementId: 'G-VFY7XZ16E9'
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
