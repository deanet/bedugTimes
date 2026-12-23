import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  increment,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

const DOWNLOAD_STATS_PATH = 'stats/downloads';

export function subscribeDownloadCount(
  onCount: (count: number) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'stats', 'downloads');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (snapshot.exists()) {
        const raw = snapshot.data()?.count;
        onCount(typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0);
      } else {
        onCount(0);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, DOWNLOAD_STATS_PATH);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function incrementDownloadCount(): Promise<number> {
  const ref = doc(db, 'stats', 'downloads');
  try {
    const nextCount = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          count: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      }
      const current = typeof snap.data()?.count === 'number' ? snap.data().count : 0;
      const updated = current + 1;
      tx.update(ref, {
        count: updated,
        updatedAt: serverTimestamp(),
      });
      return updated;
    });
    return nextCount;
  } catch (txError) {
    // Fallback to atomic updateDoc / setDoc if transaction retries fail offline
    try {
      await updateDoc(ref, {
        count: increment(1),
        updatedAt: serverTimestamp(),
      });
      return -1;
    } catch {
      try {
        await setDoc(ref, {
          count: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      } catch (finalErr) {
        handleFirestoreError(finalErr ?? txError, OperationType.WRITE, DOWNLOAD_STATS_PATH);
      }
    }
  }
}
