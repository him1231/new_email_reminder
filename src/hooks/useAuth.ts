import { useState, useEffect } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';

export type AuthStatus = 'loading' | 'unauthenticated' | 'unauthorized' | 'authorized';

export interface AuthState {
  status: AuthStatus;
  user: User | null;
}

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setState({ status: 'unauthenticated', user: null });
        return;
      }

      // Check if the signed-in user's email exists in the admins allowlist
      try {
        const email = user.email;
        if (!email) {
          setState({ status: 'unauthorized', user });
          return;
        }
        const adminDoc = await getDoc(doc(db, 'admins', email));
        if (adminDoc.exists()) {
          setState({ status: 'authorized', user });
        } else {
          setState({ status: 'unauthorized', user });
        }
      } catch {
        // Firestore permission-denied means the user is not an admin
        setState({ status: 'unauthorized', user });
      }
    });

    return unsubscribe;
  }, []);

  return state;
}
