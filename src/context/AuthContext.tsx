// ============================================================================
// LUMINA AUTH CONTEXT
// Reactive Clerk + FastAPI Authentication and Role provider
// ============================================================================

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, StudentProfile, TeacherProfile, UserRole } from '../types';
import { authService, AuthSession } from '../services/auth/authService';

interface AuthContextType {
  isInitialized: boolean;
  isLoading: boolean;
  session: AuthSession | null;
  user: User | null;
  role: UserRole;
  studentProfile: StudentProfile | null;
  teacherProfile: TeacherProfile | null;
  login: (email: string, pass: string) => Promise<AuthSession>;
  signup: (name: string, email: string, pass: string) => Promise<AuthSession>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  refreshSessionFromBackend: () => Promise<void>;
  completeTeacherOnboarding: (profile: Partial<TeacherProfile>) => Promise<void>;
  updateStudentProfile: (updates: Partial<StudentProfile>) => Promise<void>;
  updateTeacherProfile: (updates: Partial<TeacherProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  isInitialized: false,
  isLoading: false,
  session: null,
  user: null,
  role: 'STUDENT',
  studentProfile: null,
  teacherProfile: null,
  login: async () => ({} as AuthSession),
  signup: async () => ({} as AuthSession),
  logout: async () => {},
  deleteAccount: async () => false,
  refreshSessionFromBackend: async () => {},
  completeTeacherOnboarding: async () => {},
  updateStudentProfile: async () => {},
  updateTeacherProfile: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    authService.initialize().then((initialSession) => {
      setSession(initialSession);
      setIsInitialized(true);
    });

    const unsubscribe = authService.subscribe((updatedSession) => {
      setSession(updatedSession);
    });

    return unsubscribe;
  }, []);

  const login = async (email: string, pass: string): Promise<AuthSession> => {
    setIsLoading(true);
    try {
      const res = await authService.login(email, pass);
      setSession(res);
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (name: string, email: string, pass: string): Promise<AuthSession> => {
    setIsLoading(true);
    try {
      const res = await authService.signup(name, email, pass);
      setSession(res);
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await authService.logout();
      setSession(null);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteAccount = async () => {
    setIsLoading(true);
    try {
      const ok = await authService.deleteAccount();
      setSession(null);
      return ok;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshSessionFromBackend = async () => {
    setIsLoading(true);
    try {
      const res = await authService.refreshSessionFromBackend();
      if (res) setSession(res);
    } finally {
      setIsLoading(false);
    }
  };

  const completeTeacherOnboarding = async (profileData: Partial<TeacherProfile>) => {
    setIsLoading(true);
    try {
      const res = await authService.completeTeacherOnboarding(profileData);
      if (res) setSession(res);
    } finally {
      setIsLoading(false);
    }
  };

  const updateStudentProfile = async (updates: Partial<StudentProfile>) => {
    await authService.updateStudentProfile(updates);
  };

  const updateTeacherProfile = async (updates: Partial<TeacherProfile>) => {
    await authService.updateTeacherProfile(updates);
  };

  const role: UserRole = session?.user?.role || 'STUDENT';

  return (
    <AuthContext.Provider
      value={{
        isInitialized,
        isLoading,
        session,
        user: session?.user || null,
        role,
        studentProfile: session?.studentProfile || null,
        teacherProfile: session?.teacherProfile || null,
        login,
        signup,
        logout,
        deleteAccount,
        refreshSessionFromBackend,
        completeTeacherOnboarding,
        updateStudentProfile,
        updateTeacherProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
