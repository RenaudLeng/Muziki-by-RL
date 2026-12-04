import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {useCallback, useEffect, useState} from 'react';
import {auth, googleProvider, testFirestoreConnection} from '../lib/firebase';

export function useAuthSession(autoAnonymous: boolean) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [anonymousBlocked, setAnonymousBlocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseOnline, setFirebaseOnline] = useState(true);

  useEffect(() => {
    void testFirestoreConnection().then((res) => {
      setFirebaseOnline(!res.offline);
    });
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        setUser(nextUser);
        setAuthReady(true);
        setAuthError(null);
        return;
      }

      if (autoAnonymous) {
        try {
          const cred = await signInAnonymously(auth);
          setUser(cred.user);
          setAnonymousBlocked(false);
        } catch (err: unknown) {
          const code = (err as {code?: string})?.code || '';
          if (
            code === 'auth/admin-restricted-operation' ||
            code === 'auth/operation-not-allowed'
          ) {
            setAnonymousBlocked(true);
          } else {
            setAuthError(
              err instanceof Error ? err.message : 'Erreur de session Firebase.'
            );
          }
          setUser(null);
        } finally {
          setAuthReady(true);
        }
      } else {
        setUser(null);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [autoAnonymous]);

  const signInGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setAnonymousBlocked(false);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Connexion Google annulée ou bloquée.'
      );
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setUser(null);
  }, []);

  return {
    user,
    authReady,
    anonymousBlocked,
    authError,
    firebaseOnline,
    signInGoogle,
    signOutUser,
  };
}
