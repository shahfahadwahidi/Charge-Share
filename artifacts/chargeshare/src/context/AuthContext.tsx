import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { dataService } from '@/services/dataService';
import type { Profile } from '@/types/database';

type AuthState = {
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<Profile | null>;
  setProfile: (profile: Profile | null) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const current = await dataService.auth.getCurrentProfile();
    setProfile(current);
    return current;
  }, []);

  useEffect(() => {
    let active = true;
    let authChanged = false;
    const unsubscribe = dataService.auth.onAuthChange((nextProfile) => {
      authChanged = true;
      if (active) {
        setProfile(nextProfile);
        setLoading(false);
      }
    });
    dataService.auth.getCurrentProfile()
      .then((current) => { if (active && !authChanged) setProfile(current); })
      .catch(() => { if (active && !authChanged) setProfile(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={{ profile, loading, refreshProfile, setProfile }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
