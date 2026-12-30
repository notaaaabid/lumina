// ============================================================================
// LUMINA AUTH CONTEXT
// Clerk Authentication & Role Management Provider
// ============================================================================

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useAuth as useClerkAuth, useUser, getClerkInstance } from '@clerk/expo';
import { router } from 'expo-router';
import {
  StudentProfile,
  TeacherProfile,
  User,
  UserRole,
} from '../types';
import {
  authService,
  AuthSession,
  ClerkUserSnapshot,
  resolveRoleFromPublicMetadata,
} from '../services/auth/authService';
import {
  isDeviceOnline,
  resetAccountDisabledState,
  resetUnauthorizedState,
  setApiAuthHandlers,
} from '../lib/apiClient';
import { syncEngine } from '../services/sync/syncEngine';
import { contentService } from '../services/learning/contentService';
import '../services/learning/learningService';
import '../services/learning/sessionTimeService';
import '../services/assessments/assessmentService';
import { parseClerkError } from '../utils/clerkErrors';

interface AuthContextType {
  isInitialized: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  isLoading: boolean;
  session: AuthSession | null;
  user: User | null;
  role: UserRole;
  studentProfile: StudentProfile | null;
  teacherProfile: TeacherProfile | null;
  accountDisabled: boolean;
  clearAccountDisabled: () => void;
  adminBlockedMessage: string | null;
  clearAdminBlockedMessage: () => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ success: boolean; error?: string }>;
  refreshSessionFromBackend: () => Promise<void>;
  completeTeacherOnboarding: (profile: Partial<TeacherProfile>) => Promise<void>;
  updateUserProfile: (updates: {
    name?: string;
    avatar?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  updatePassword: (params: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<{ success: boolean; error?: string }>;
  updateStudentProfile: (updates: Partial<StudentProfile>) => Promise<void>;
  updateTeacherProfile: (updates: Partial<TeacherProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  isInitialized: false,
  isLoaded: false,
  isSignedIn: false,
  isLoading: false,
  session: null,
  user: null,
  role: 'STUDENT',
  studentProfile: null,
  teacherProfile: null,
  accountDisabled: false,
  clearAccountDisabled: () => {},
  adminBlockedMessage: null,
  clearAdminBlockedMessage: () => {},
  logout: async () => {},
  deleteAccount: async () => ({ success: false }),
  refreshSessionFromBackend: async () => {},
  completeTeacherOnboarding: async () => {},
  updateUserProfile: async () => ({ success: false }),
  updatePassword: async () => ({ success: false }),
  updateStudentProfile: async () => {},
  updateTeacherProfile: async () => {},
});

function splitFullName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || '';
  const rest = parts.slice(1).join(' ');
  return rest ? { firstName, lastName: rest } : { firstName };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isLoaded: isAuthLoaded, isSignedIn, sessionId, signOut, getToken } = useClerkAuth();
  const { isLoaded: isUserLoaded, user: clerkUser } = useUser();

  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [accountDisabled, setAccountDisabled] = useState(false);
  const [adminBlockedMessage, setAdminBlockedMessage] = useState<string | null>(null);
  const [hydratedBootstrapKey, setHydratedBootstrapKey] = useState<string | null>(null);

  // Refs keep Clerk callback references stable so effects never loop on re-renders
  const getTokenRef = useRef(getToken);
  const signOutRef = useRef(signOut);
  const isSignedInRef = useRef(Boolean(isSignedIn));
  const isAuthLoadedRef = useRef(Boolean(isAuthLoaded));
  const clerkUserRef = useRef(clerkUser);

  const primaryEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress ||
    '';
  const clerkUserId = clerkUser?.id ?? null;
  const clerkFullName = clerkUser?.fullName ?? '';
  const clerkFirstName = clerkUser?.firstName ?? '';
  const clerkLastName = clerkUser?.lastName ?? '';
  const clerkRoleRaw =
    typeof clerkUser?.publicMetadata?.role === 'string' ? clerkUser.publicMetadata.role : '';
  const clerkCreatedAtIso = clerkUser?.createdAt ? clerkUser.createdAt.toISOString() : '';
  const clerkLastSignInIso = clerkUser?.lastSignInAt ? clerkUser.lastSignInAt.toISOString() : '';

  useEffect(() => {
    getTokenRef.current = getToken;
    signOutRef.current = signOut;
    isSignedInRef.current = Boolean(isSignedIn);
    isAuthLoadedRef.current = Boolean(isAuthLoaded);
    clerkUserRef.current = clerkUser;
    // Intentionally keyed on primitive Clerk state only so Clerk object identity never loops effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isAuthLoaded,
    isSignedIn,
    isUserLoaded,
    clerkUserId,
    clerkFullName,
    clerkFirstName,
    clerkLastName,
    clerkRoleRaw,
    primaryEmail,
  ]);

  const lastSyncedKeyRef = useRef<string | null>(null);
  const adminSignOutUserIdRef = useRef<string | null>(null);
  const accountDisabledHandledRef = useRef<boolean>(false);
  const bootstrappedSessionKeyRef = useRef<string | null>(null);
  const expectedBootstrapKeyRef = useRef<string | null>(null);

  const clearAdminBlockedMessage = useCallback(() => {
    setAdminBlockedMessage(null);
  }, []);

  const clearAccountDisabled = useCallback(() => {
    accountDisabledHandledRef.current = false;
    resetAccountDisabledState();
    resetUnauthorizedState();
    setAccountDisabled(false);
  }, []);

  const handleAccountDisabled = useCallback(async () => {
    if (accountDisabledHandledRef.current) return;
    accountDisabledHandledRef.current = true;

    const disabledUserId =
      clerkUserRef.current?.id || authService.getCurrentUser()?.id || null;

    lastSyncedKeyRef.current = 'account_disabled';
    bootstrappedSessionKeyRef.current = null;
    syncEngine.stopForAccountDisabled(disabledUserId);
    contentService.stopSessionOnly();
    setHydratedBootstrapKey(null);
    authService.clearAuthSessionOnly();
    setSession(null);
    setAccountDisabled(true);

    try {
      await signOutRef.current();
    } catch {
      // Ignore if session already revoked/signed out
    }

    router.replace('/(auth)/account-disabled');
  }, []);

  const handleUnauthorized = useCallback(async () => {
    lastSyncedKeyRef.current = 'signed_out';
    bootstrappedSessionKeyRef.current = null;
    syncEngine.stopSessionOnly();
    setHydratedBootstrapKey(null);
    authService.clearAuthSessionOnly();
    setSession(null);
    try {
      await signOutRef.current();
    } catch {
      // Ignore if already signed out
    }
  }, []);

  useEffect(() => {
    setApiAuthHandlers({
      getToken: async (options) => {
        const opts = options?.skipCache ? { skipCache: true } : undefined;
        if (isAuthLoadedRef.current) {
          const hookToken = await getTokenRef.current(opts).catch(() => null);
          if (hookToken) return hookToken;
        }
        try {
          return (await getClerkInstance()?.session?.getToken(opts)) ?? null;
        } catch {
          return null;
        }
      },
      onUnauthorized: handleUnauthorized,
      onAccountDisabled: handleAccountDisabled,
    });
  }, [handleUnauthorized, handleAccountDisabled]);

  useEffect(() => {
    const unsubscribe = authService.subscribe((updatedSession) => {
      setSession((prev) => (prev === updatedSession ? prev : updatedSession));
    });
    return unsubscribe;
  }, []);

  const displayName = useMemo(() => {
    if (!clerkUserId) return '';
    return (
      clerkFullName.trim() ||
      [clerkFirstName, clerkLastName].filter(Boolean).join(' ').trim() ||
      primaryEmail.split('@')[0] ||
      'Learner'
    );
  }, [clerkUserId, clerkFullName, clerkFirstName, clerkLastName, primaryEmail]);

  const clerkRole: UserRole = useMemo(() => {
    return resolveRoleFromPublicMetadata(clerkRoleRaw ? { role: clerkRoleRaw } : undefined);
  }, [clerkRoleRaw]);

  useEffect(() => {
    let active = true;

    const syncClerk = async () => {
      try {
        if (!isAuthLoaded || (isSignedIn && !isUserLoaded)) {
          return;
        }

        if (accountDisabledHandledRef.current) {
          if (active) {
            setSession((prev) => (prev === null ? prev : null));
            setIsInitialized(true);
          }
          return;
        }

        if (!isSignedIn || !clerkUserId) {
          adminSignOutUserIdRef.current = null;
          if (lastSyncedKeyRef.current !== 'signed_out' && lastSyncedKeyRef.current !== 'account_disabled') {
            lastSyncedKeyRef.current = 'signed_out';
            authService.clearAuthSessionOnly();
          }
          if (active) {
            setSession((prev) => (prev === null ? prev : null));
            setIsInitialized(true);
          }
          return;
        }

        if (clerkRole === 'ADMIN') {
          if (adminSignOutUserIdRef.current !== clerkUserId) {
            adminSignOutUserIdRef.current = clerkUserId;
            lastSyncedKeyRef.current = `admin_blocked:${clerkUserId}`;
            if (active) {
              setAdminBlockedMessage(
                'Admin accounts are managed on the Lumina Admin Web Portal and cannot sign in to the mobile app.'
              );
              setSession(null);
              setIsInitialized(true);
            }
            authService.clearAuthSessionOnly();
            try {
              await signOutRef.current();
            } catch {
              // Ignore sign-out errors
            }
          }
          return;
        }

        const syncKey = `${clerkUserId}:${clerkRole}:${displayName}:${primaryEmail}`;
        if (lastSyncedKeyRef.current === syncKey && authService.getCurrentSession()) {
          if (active) {
            setIsInitialized(true);
          }
          return;
        }

        lastSyncedKeyRef.current = syncKey;

        const snapshot: ClerkUserSnapshot = {
          id: clerkUserId,
          email: primaryEmail,
          name: displayName,
          role: clerkRole,
          createdAt: clerkCreatedAtIso || new Date().toISOString(),
          lastLoginAt: clerkLastSignInIso || new Date().toISOString(),
        };

        const token = await getTokenRef.current().catch(() => null);
        const synced = await authService.syncFromClerkUser(snapshot, token);
        if (active) {
          setSession(synced);
          setIsInitialized(true);
        }
      } catch {
        if (active) {
          setIsInitialized(true);
        }
      }
    };

    void syncClerk();

    return () => {
      active = false;
    };
  }, [
    isAuthLoaded,
    isUserLoaded,
    isSignedIn,
    clerkUserId,
    clerkRole,
    displayName,
    primaryEmail,
    clerkCreatedAtIso,
    clerkLastSignInIso,
  ]);

  const expectedBootstrapKey =
    isAuthLoaded && isSignedIn && isUserLoaded && clerkUserId && clerkRole !== 'ADMIN'
      ? `${sessionId || 'active'}:${clerkUserId}`
      : null;

  const bootstrapBackendUser = useCallback(
    async (
      userId: string,
      bootstrapKey: string,
      roleForSync: UserRole,
      isStillActive: () => boolean = () => true
    ) => {
      try {
        const localCompleted = Boolean(
          authService.getCurrentSession()?.studentProfile?.onboardingAssessmentCompleted
        );
        const online = await isDeviceOnline();

        if (!isStillActive()) return;

        // If local state is already onboarded or device is offline, release the UI immediately
        // and sync the outbox + server state in the background without blocking.
        if (roleForSync !== 'STUDENT' || !online || localCompleted) {
          setHydratedBootstrapKey(bootstrapKey);
          if (roleForSync === 'STUDENT') {
            void contentService.startForUser(userId);
          }
          void syncEngine.startForUser(userId);
          return;
        }

        // Fresh sign-in while online with no local assessment completion yet:
        // pull once so returning students route straight to Home instead of Onboarding Assessment.
        void contentService.startForUser(userId);
        await syncEngine.startForUser(userId);
      } catch {
        // Offline-first: never block sign-in if network sync encounters an error
      } finally {
        if (isStillActive() || expectedBootstrapKeyRef.current === bootstrapKey) {
          setHydratedBootstrapKey(bootstrapKey);
        }
      }
    },
    []
  );

  const hasSessionForCurrentUser = Boolean(
    session && clerkUserId && session.user.id === clerkUserId
  );

  useEffect(() => {
    expectedBootstrapKeyRef.current = expectedBootstrapKey;
  }, [expectedBootstrapKey]);

  useEffect(() => {
    if (!isAuthLoaded || !isSignedIn) {
      bootstrappedSessionKeyRef.current = null;
      return;
    }

    if (
      !isUserLoaded ||
      !clerkUserId ||
      clerkRole === 'ADMIN' ||
      accountDisabledHandledRef.current ||
      !hasSessionForCurrentUser ||
      !expectedBootstrapKey
    ) {
      return;
    }

    if (bootstrappedSessionKeyRef.current === expectedBootstrapKey) {
      return;
    }

    bootstrappedSessionKeyRef.current = expectedBootstrapKey;
    resetUnauthorizedState();
    resetAccountDisabledState();
    let active = true;

    void bootstrapBackendUser(clerkUserId, expectedBootstrapKey, clerkRole, () => active);

    return () => {
      active = false;
    };
  }, [
    isAuthLoaded,
    isSignedIn,
    isUserLoaded,
    clerkUserId,
    clerkRole,
    hasSessionForCurrentUser,
    expectedBootstrapKey,
    bootstrapBackendUser,
  ]);

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      lastSyncedKeyRef.current = 'signed_out';
      bootstrappedSessionKeyRef.current = null;
      syncEngine.stopSessionOnly();
      contentService.stopSessionOnly();
      setHydratedBootstrapKey(null);
      await signOutRef.current();
      authService.clearAuthSessionOnly();
      setSession(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    const activeClerkUser = clerkUserRef.current;
    if (!activeClerkUser) {
      return { success: false, error: 'You must be signed in to delete your account.' };
    }
    const targetUserId = activeClerkUser.id;
    setIsLoading(true);
    try {
      await activeClerkUser.delete();
      lastSyncedKeyRef.current = 'signed_out';
      bootstrappedSessionKeyRef.current = null;
      syncEngine.stopSessionOnly();
      contentService.stopSessionOnly();
      setHydratedBootstrapKey(null);
      await authService.clearUserLocalData(targetUserId);
      setSession(null);
      try {
        await signOutRef.current();
      } catch {
        // Clerk session may already be invalidated after user.delete()
      }
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: parseClerkError(err, 'Could not delete your account. Please try again.').message,
      };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshSessionFromBackend = useCallback(async () => {
    const activeClerkUser = clerkUserRef.current;
    if (activeClerkUser) {
      await activeClerkUser.reload().catch(() => {});
    }
    await authService.refreshSessionFromBackend();
  }, []);

  const completeTeacherOnboarding = useCallback(async (profileData: Partial<TeacherProfile>) => {
    setIsLoading(true);
    try {
      const res = await authService.completeTeacherOnboarding(profileData);
      if (res) setSession(res);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateUserProfile = useCallback(
    async (updates: {
      name?: string;
      avatar?: string;
    }): Promise<{ success: boolean; error?: string }> => {
      const activeClerkUser = clerkUserRef.current;
      if (updates.name !== undefined) {
        const trimmed = updates.name.trim();
        if (!trimmed) {
          return { success: false, error: 'Name cannot be empty.' };
        }
        if (activeClerkUser) {
          try {
            const { firstName, lastName } = splitFullName(trimmed);
            await activeClerkUser.update({
              firstName,
              lastName: lastName ?? '',
            });
          } catch (err: unknown) {
            return {
              success: false,
              error: parseClerkError(err, 'Could not save your name to your account.').message,
            };
          }
        }
      }

      const res = await authService.updateUserProfile(updates);
      if (!res.user) {
        return { success: false, error: res.error || 'Could not update profile.' };
      }
      return { success: true };
    },
    []
  );

  const updatePassword = useCallback(
    async (params: {
      currentPassword?: string;
      newPassword: string;
    }): Promise<{ success: boolean; error?: string }> => {
      const activeClerkUser = clerkUserRef.current;
      if (!activeClerkUser) {
        return { success: false, error: 'You must be signed in to update your password.' };
      }
      try {
        await activeClerkUser.updatePassword({
          ...(params.currentPassword ? { currentPassword: params.currentPassword } : {}),
          newPassword: params.newPassword,
          signOutOfOtherSessions: false,
        });
        return { success: true };
      } catch (err: unknown) {
        return {
          success: false,
          error: parseClerkError(err, 'Could not update password.').message,
        };
      }
    },
    []
  );

  const updateStudentProfile = useCallback(async (updates: Partial<StudentProfile>) => {
    await authService.updateStudentProfile(updates);
  }, []);

  const updateTeacherProfile = useCallback(async (updates: Partial<TeacherProfile>) => {
    await authService.updateTeacherProfile(updates);
  }, []);

  const role: UserRole = useMemo(() => {
    if (session?.user?.role) return session.user.role;
    return clerkRole;
  }, [session?.user?.role, clerkRole]);

  const isLoaded = Boolean(
    isAuthLoaded && (!isSignedIn || (isUserLoaded && (clerkRole === 'ADMIN' || session !== null)))
  );

  const isStudentHydrationReady =
    clerkRole !== 'STUDENT' ||
    !expectedBootstrapKey ||
    hydratedBootstrapKey === expectedBootstrapKey;

  const signedInReady = Boolean(isSignedIn && session && role !== 'ADMIN');

  const value = useMemo<AuthContextType>(
    () => ({
      isInitialized: Boolean(isInitialized && isLoaded && isStudentHydrationReady),
      isLoaded,
      isSignedIn: signedInReady,
      isLoading,
      session,
      user: session?.user || null,
      role,
      studentProfile: session?.studentProfile || null,
      teacherProfile: session?.teacherProfile || null,
      accountDisabled,
      clearAccountDisabled,
      adminBlockedMessage,
      clearAdminBlockedMessage,
      logout,
      deleteAccount,
      refreshSessionFromBackend,
      completeTeacherOnboarding,
      updateUserProfile,
      updatePassword,
      updateStudentProfile,
      updateTeacherProfile,
    }),
    [
      isInitialized,
      isLoaded,
      isStudentHydrationReady,
      signedInReady,
      isLoading,
      session,
      role,
      accountDisabled,
      clearAccountDisabled,
      adminBlockedMessage,
      clearAdminBlockedMessage,
      logout,
      deleteAccount,
      refreshSessionFromBackend,
      completeTeacherOnboarding,
      updateUserProfile,
      updatePassword,
      updateStudentProfile,
      updateTeacherProfile,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
