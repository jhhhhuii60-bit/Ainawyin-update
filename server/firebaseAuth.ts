import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

let cachedConfig: FirebaseAppletConfig | null = null;

export function getFirebaseAppletConfig(): FirebaseAppletConfig | null {
  if (cachedConfig) return cachedConfig;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return null;
  try {
    cachedConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    return cachedConfig;
  } catch {
    return null;
  }
}

export interface VerifiedFirebaseCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  isCustomClaimAdmin: boolean;
  isBootstrappedAdmin: boolean;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'tl446778@gmail.com';

function ensureAdminApp(): boolean {
  const cfg = getFirebaseAppletConfig();
  if (!cfg?.projectId) return false;
  if (getApps().length === 0) {
    // Only projectId is needed for verifyIdToken() (no IAM permissions required)
    initializeApp({ projectId: cfg.projectId });
  }
  return true;
}

export async function verifyFirebaseBearerToken(
  token: string | undefined
): Promise<VerifiedFirebaseCaller | null> {
  if (!token || !token.includes('.')) return null;
  if (!ensureAdminApp()) return null;

  try {
    const decoded: DecodedIdToken = await getAuth().verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    return {
      uid: decoded.uid,
      email,
      emailVerified,
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      isCustomClaimAdmin: decoded.admin === true || decoded.role === 'admin',
      isBootstrappedAdmin: email === BOOTSTRAPPED_ADMIN_EMAIL && emailVerified,
    };
  } catch {
    return null;
  }
}
