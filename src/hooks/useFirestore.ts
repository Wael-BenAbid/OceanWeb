import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  onSnapshot,
  orderBy,
  Timestamp,
  type QueryConstraint,
  type FirestoreError,
  type Unsubscribe
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function useFirestore() {
  return {
    // List collection with optional query
    list: async <T>(collectionPath: string, whereClauses: QueryConstraint[] = [], orderField?: string) => {
      try {
        const q = query(
          collection(db, collectionPath),
          ...whereClauses,
          ...(orderField ? [orderBy(orderField, 'desc')] : [])
        );
        const snapshot = await getDocs(q);
        return snapshot.docs.map((snapshotDoc: any) => ({
          ...snapshotDoc.data(),
          id: snapshotDoc.id
        } as T));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      }
    },

    // Get single doc
    get: async <T>(collectionPath: string, id: string) => {
      try {
        const docRef = doc(db, collectionPath, id);
        const snapshot = await getDoc(docRef);
        if (snapshot.exists()) {
          return { ...snapshot.data(), id: snapshot.id } as T;
        }
        return null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `${collectionPath}/${id}`);
      }
    },

    // Add doc
    create: async <T extends object>(collectionPath: string, data: T, id?: string) => {
      try {
        const payload = {
          ...data,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        };

        if (id && id.trim()) {
          const docRef = doc(db, collectionPath, id.trim());
          await setDoc(docRef, payload as any);
          return docRef.id;
        }

        const docRef = await addDoc(collection(db, collectionPath), payload);
        return docRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, collectionPath);
      }
    },

    // Update doc
    update: async <T extends object>(collectionPath: string, id: string, data: Partial<T>) => {
      try {
        const docRef = doc(db, collectionPath, id);
        await updateDoc(docRef, {
          ...data,
          updatedAt: Timestamp.now(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${collectionPath}/${id}`);
      }
    },

    // Delete doc
    remove: async (collectionPath: string, id: string) => {
      try {
        const docRef = doc(db, collectionPath, id);
        await deleteDoc(docRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `${collectionPath}/${id}`);
      }
    },

    // Real-time listener
    subscribe: <T>(
      collectionPath: string,
      callback: (data: T[]) => void,
      whereClauses: any[] = [],
      onError?: (error: FirestoreError) => void
    ) => {
      if (collectionPath === 'employees' || collectionPath === 'attendance') {
        console.warn(`Blocked legacy Firestore listener on "${collectionPath}". Use "workers" or "workers/{workerId}/attendance_months" instead.`);
        callback([] as T[]);
        return (() => undefined) as Unsubscribe;
      }

      try {
        const q = query(collection(db, collectionPath), ...(whereClauses as QueryConstraint[]));
        return onSnapshot(q, (snapshot) => {
          const data = snapshot.docs.map((snapshotDoc: any) => ({
            ...snapshotDoc.data(),
            id: snapshotDoc.id
          } as T));
          callback(data);
        }, (error: FirestoreError) => {
          console.error('Firestore Error:', JSON.stringify({
            error: error.message,
            operationType: OperationType.LIST,
            path: collectionPath,
            authInfo: {
              userId: auth.currentUser?.uid,
              email: auth.currentUser?.email,
              emailVerified: auth.currentUser?.emailVerified,
              isAnonymous: auth.currentUser?.isAnonymous,
            }
          }));
          onError?.(error);
          callback([] as T[]);
        }) as Unsubscribe;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      }
    }
  };
}
