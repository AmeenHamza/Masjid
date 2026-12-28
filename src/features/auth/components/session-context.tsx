'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { can, type Access, type Action, type Section } from '@/features/auth/permissions';

export type SessionInfo = Access & { id: string; name: string };

const SessionContext = createContext<SessionInfo | null>(null);

export function SessionProvider({ session, children }: { session: SessionInfo; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a SessionProvider');
  return session;
}

/** Hides what the user may not do. The server checks every request itself. */
export function useCan(section: string) {
  const session = useSession();
  return (action: Action) => can(session, section as Section, action);
}
