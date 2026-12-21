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
import { useAuth as useClerkAuth, useUser } from '@clerk/expo';
import { User, StudentProfile, TeacherProfile, UserRole } from '../types';
import {
  authService,
  AuthSession,
  ClerkUserSnapshot,
  resolveRoleFromPublicMetadata,
} from '../services/auth/authService';
import { setApiAuthHandlers } from '../lib/apiClient';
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
  const { isLoaded: isAuthLoaded, isSignedIn, signOut, getToken } = useClerkAuth();
  const { isLoaded: isUserLoaded, user: clerkUser } = useUser();

  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [adminBlockedMessage, setAdminBlockedMessage] = useState<string | null>(null);

  // Refs keep Clerk callback references stable so effects never loop on re-renders
  const getTokenRef = useRef(getToken);
  const signOutRef = useRef(signOut);
  const isSignedInRef = useRef(Boolean(isSignedIn));
  const isAuthLoadedRef = useRef(Boolean(isAuthLoaded));
  const clerkUserRef = useRef(clerkUser);

  useEffect(() => {
    getTokenRef.current = getToken;
    signOutRef.current = signOut;
    isSignedInRef.current = Boolean(isSignedIn);
    isAuthLoadedRef.current = Boolean(isAuthLoaded);
    clerkUserRef.current = clerkUser;
  }, [getToken, signOut, isSignedIn, isAuthLoaded, clerkUser]);

  const lastSyncedKeyRef = useRef<string | null>(null);
  const adminSignOutUserIdRef = useRef<string | null>(null);

  const clearAdminBlockedMessage = useCallback(() => {
    setAdminBlockedMessage(null);
  }, []);

  const handleUnauthorized = useCallback(async () => {
    lastSyncedKeyRef.current = 'signed_out';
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
        if (!isAuthLoadedRef.current || !isSignedInRef.current) return null;
        return getTokenRef.current(options?.skipCache ? { skipCache: true } : undefined);
      },
      onUnauthorized: handleUnauthorized,
    });
  }, [handleUnauthorized]);

  useEffect(() => {
    const unsubscribe = authService.subscribe((updatedSession) => {
      setSession((prev) => (prev === updatedSession ? prev : updatedSession));
    });
    return unsubscribe;
  }, []);

  const primaryEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress ||
    '';

  const displayName = useMemo(() => {
    if (!clerkUser) return '';
    return (
      clerkUser.fullName?.trim() ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      primaryEmail.split('@')[0] ||
      'Learner'
    );
  }, [clerkUser, primaryEmail]);

  const clerkRole: UserRole = useMemo(() => {
    if (!clerkUser) return 'STUDENT';
    return resolveRoleFromPublicMetadata(clerkUser.publicMetadata);
  }, [clerkUser]);

  const clerkUserId = clerkUser?.id ?? null;
  const clerkCreatedAtIso = clerkUser?.createdAt ? clerkUser.createdAt.toISOString() : '';
  const clerkLastSignInIso = clerkUser?.lastSignInAt ? clerkUser.lastSignInAt.toISOString() : '';

  useEffect(() => {
    let active = true;

    const syncClerk = async () => {
      if (!isAuthLoaded || (isSignedIn && !isUserLoaded)) {
        return;
      }

      if (!isSignedIn || !clerkUserId) {
        adminSignOutUserIdRef.current = null;
        if (lastSyncedKeyRef.current !== 'signed_out') {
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

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      lastSyncedKeyRef.current = 'signed_out';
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

  const signedInReady = Boolean(isSignedIn && session && role !== 'ADMIN');

  const value = useMemo<AuthContextType>(
    () => ({
      isInitialized: Boolean(isInitialized && isLoaded),
      isLoaded,
      isSignedIn: signedInReady,
      isLoading,
      session,
      user: session?.user || null,
      role,
      studentProfile: session?.studentProfile || null,
      teacherProfile: session?.teacherProfile || null,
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
      signedInReady,
      isLoading,
      session,
      role,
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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
