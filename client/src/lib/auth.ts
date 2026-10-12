import { createContext, useContext } from 'react';

import type { UserRole } from '@caterconnect/shared';

export interface SessionUser {
  id: number;
  role: UserRole;
  email: string;
  fullName: string;
}

export interface RegisterFormValues {
  role: 'CUSTOMER' | 'CATERER';
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  businessName?: string;
  baseCity?: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  /** 'loading' until the initial session check completes. */
  status: 'loading' | 'ready';
  signIn: (email: string, password: string) => Promise<SessionUser>;
  register: (values: RegisterFormValues) => Promise<SessionUser>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

/** Redirect targets only ever come from our own guard, but never trust navigation state. */
export function safeRedirectTarget(from: unknown): string {
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}
