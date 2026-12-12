import {FirebaseError} from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInAnonymously,
  signInWithCredential,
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
  PasswordResetResult,
  sendPasswordResetForIdentifier,
  testFirestoreConnection,
  translateFirebaseAuthError,
} from '../lib/firebase';

export interface LinkGoogleResult {
  ok: boolean;
  mode?: 'linked' | 'restored' | 'switched';
  email?: string | null;
  message: string;
}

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

  const sendPasswordReset = useCallback(
    async (identifierOrEmail: string): Promise<PasswordResetResult> => {
      return sendPasswordResetForIdentifier(identifierOrEmail);
    },
    []
  );

  const linkOrSignInGoogle = useCallback(async (): Promise<LinkGoogleResult> => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const current = auth.currentUser;
      if (current && current.isAnonymous) {
        try {
          const linked = await linkWithPopup(current, googleProvider);
          setUser(linked.user);
          setAnonymousBlocked(false);
          return {
            ok: true,
            mode: 'linked',
            email: linked.user.email,
            message: 'Pass Habitué sauvegardé sur votre compte Google ! Vos points sont conservés.',
          };
        } catch (linkErr: unknown) {
          const code = (linkErr as {code?: string})?.code || '';
          if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
            const pendingCred =
              linkErr instanceof FirebaseError
                ? GoogleAuthProvider.credentialFromError(linkErr)
                : null;
            if (pendingCred) {
              const signed = await signInWithCredential(auth, pendingCred);
              setUser(signed.user);
              setAnonymousBlocked(false);
              return {
                ok: true,
                mode: 'restored',
                email: signed.user.email,
                message: 'Compte Google reconnu : votre Pass Habitué a été restauré !',
              };
            }
            const signed = await signInWithPopup(auth, googleProvider);
            setUser(signed.user);
            setAnonymousBlocked(false);
            return {
              ok: true,
              mode: 'restored',
              email: signed.user.email,
              message: 'Compte Google reconnu : votre Pass Habitué a été restauré !',
            };
          }
          if (code === 'auth/provider-already-linked') {
            return {
              ok: true,
              mode: 'linked',
              email: current.email,
              message: 'Votre Pass est déjà relié à votre compte Google.',
            };
          }
          const msg = translateFirebaseAuthError(linkErr);
          setAuthError(msg);
          return {ok: false, message: msg};
        }
      }

      const selectProvider = new GoogleAuthProvider();
      selectProvider.setCustomParameters({prompt: 'select_account'});
      const cred = await signInWithPopup(auth, current ? selectProvider : googleProvider);
      setUser(cred.user);
      setAnonymousBlocked(false);
      return {
        ok: true,
        mode: 'switched',
        email: cred.user.email,
        message: `Connecté avec ${cred.user.email || 'Google'}.`,
      };
    } catch (err: unknown) {
      const msg = translateFirebaseAuthError(err);
      setAuthError(msg);
      return {ok: false, message: msg};
    } finally {
      setAuthBusy(false);
    }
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
    sendPasswordReset,
    linkOrSignInGoogle,
    signInGoogle,
    signOutUser,
    clearAuthError,
  };
}
