import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  User,
} from 'firebase/auth';
import {useCallback, useEffect, useState} from 'react';
import {
  auth,
  googleProvider,
  identifierToAuthEmail,
  testFirestoreConnection,
  translateFirebaseAuthError,
} from '../lib/firebase';

export function useAuthSession(autoAnonymous: boolean) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [anonymousBlocked, setAnonymousBlocked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [firebaseOnline, setFirebaseOnline] = useState(true);

  useEffect(() => {
    void testFirestoreConnection().then((res) => {
      setFirebaseOnline(!res.offline);
    });
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          setAnonymousBlocked(false);
          setAuthError(null);
        }
      })
      .catch((err: unknown) => {
        setAuthError(translateFirebaseAuthError(err));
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
            setAuthError(translateFirebaseAuthError(err));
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

  const signInWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<User | null> => {
      const authEmail = identifierToAuthEmail(identifier);
      if (!authEmail || !password) {
        setAuthError('Veuillez saisir votre identifiant et votre mot de passe.');
        return null;
      }
      setAuthError(null);
      setAuthBusy(true);
      try {
        const cred = await signInWithEmailAndPassword(auth, authEmail, password);
        setUser(cred.user);
        setAnonymousBlocked(false);
        return cred.user;
      } catch (err: unknown) {
        setAuthError(translateFirebaseAuthError(err));
        return null;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const registerWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<User | null> => {
      const authEmail = identifierToAuthEmail(identifier);
      if (!authEmail || password.length < 6) {
        setAuthError(
          'Saisissez un identifiant valide et un mot de passe d’au moins 6 caractères.'
        );
        return null;
      }
      setAuthError(null);
      setAuthBusy(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
        setUser(cred.user);
        setAnonymousBlocked(false);
        return cred.user;
      } catch (err: unknown) {
        setAuthError(translateFirebaseAuthError(err));
        return null;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ok: boolean; message: string}> => {
      if (!auth.currentUser || !auth.currentUser.email) {
        return {ok: false, message: 'Aucun compte connecté par mot de passe.'};
      }
      if (newPassword.length < 6) {
        return {ok: false, message: 'Le nouveau mot de passe doit contenir au moins 6 caractères.'};
      }
      try {
        const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
        await reauthenticateWithCredential(auth.currentUser, credential);
        await updatePassword(auth.currentUser, newPassword);
        return {ok: true, message: 'Mot de passe mis à jour avec succès.'};
      } catch (err: unknown) {
        return {ok: false, message: translateFirebaseAuthError(err)};
      }
    },
    []
  );

  const signInGoogle = useCallback(async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setAnonymousBlocked(false);
    } catch (err: unknown) {
      const code = (err as {code?: string})?.code || '';
      const isTopLevel =
        typeof window !== 'undefined' && window.self === window.top;
      if (
        isTopLevel &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          setAuthError(translateFirebaseAuthError(redirectErr));
          return;
        }
      }
      setAuthError(translateFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setUser(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const isPasswordUser = Boolean(
    user?.providerData?.some((provider) => provider.providerId === 'password')
  );

  return {
    user,
    authReady,
    authBusy,
    anonymousBlocked,
    authError,
    firebaseOnline,
    isPasswordUser,
    signInWithCredentials,
    registerWithCredentials,
    changeOwnPassword,
    signInGoogle,
    signOutUser,
    clearAuthError,
  };
}
