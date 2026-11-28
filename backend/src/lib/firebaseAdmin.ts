import * as admin from 'firebase-admin';
import { App, getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

let adminApp: App | null = null;

export function getFirebaseAdminApp(): App | null {
  if (adminApp) return adminApp;
  if (getApps().length > 0) { adminApp = getApps()[0]; return adminApp; }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    adminApp = initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
    console.log('[Firebase Admin] Initialized with service account');
  } else {
    console.warn('[Firebase Admin] Credentials not configured — Firebase ID token verification disabled (dev mode)');
  }
  return adminApp;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<{
  uid: string;
  phone_number?: string;
}> {
  const app = getFirebaseAdminApp();
  if (!app) {
    throw new Error(
      'Firebase Admin not initialized. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY to backend .env'
    );
  }
  const decoded = await getAuth(app).verifyIdToken(idToken, true);
  return { uid: decoded.uid, phone_number: decoded.phone_number };
}
