import { STUDIO_LITE_PLANS } from '../config/plans';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { type PlanTier } from '../components/wizard/wizardStorage';

export type AuthProviderType = 'email' | 'google';

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  provider?: AuthProviderType;
  plan?: PlanTier;
  credits?: number;
}

interface StoredAuthSession {
  user: AuthUser | null;
  planTier: PlanTier;
  selectedPlanForAuth: PlanTier;
  credits?: number;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isSessionChecking: boolean;
  planTier: PlanTier;
  selectedPlanForAuth: PlanTier;
  credits: number;
  setCredits: (nextCredits: number) => void;
  setSelectedPlanForAuth: (plan: PlanTier) => void;
  setPlanTier: (plan: PlanTier) => void;
  completeAuth: (userData: AuthUser, planOverride?: PlanTier) => void;
  clearSession: (preservePlan?: boolean) => void;
  logout: () => Promise<boolean>;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3030';
const AUTH_STORAGE_KEY = 'cempa_auth_session_v1';

const DEFAULT_AUTH_SESSION: StoredAuthSession = {
  user: null,
  planTier: 'free_trial',
  selectedPlanForAuth: 'free_trial',
  credits: STUDIO_LITE_PLANS.free_trial.credits.initialCredits,
};

function readStoredAuthSession(): StoredAuthSession {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_AUTH_SESSION;
    }

    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    const restoredCredits =
      typeof parsed.credits === 'number'
        ? parsed.credits
        : typeof parsed.user?.credits === 'number'
        ? parsed.user.credits
        : STUDIO_LITE_PLANS.free_trial.credits.initialCredits;

    return {
      user: parsed.user ?? null,
      planTier: parsed.planTier ?? 'free_trial',
      selectedPlanForAuth: parsed.selectedPlanForAuth ?? 'free_trial',
      credits: restoredCredits,
    };
  } catch {
    return DEFAULT_AUTH_SESSION;
  }
}

function writeStoredAuthSession(session: StoredAuthSession): void {
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignorar si el almacenamiento no está disponible
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export interface AuthProviderProps {
  children: ReactNode;
}

function AuthProvider({ children }: AuthProviderProps) {
  const revision = useRef(0);
  const initialSession = useMemo(() => readStoredAuthSession(), []);

  const [isSessionChecking, setIsSessionChecking] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [planTier, setPlanTierState] = useState<PlanTier>(
    initialSession.planTier
  );
  const [selectedPlanForAuth, setSelectedPlanForAuthState] = useState<PlanTier>(
    initialSession.selectedPlanForAuth
  );
  const [credits, setCreditsState] = useState<number>(
    initialSession.credits ?? STUDIO_LITE_PLANS.free_trial.credits.initialCredits
  );

  useEffect(() => {
    writeStoredAuthSession({
      user,
      planTier,
      selectedPlanForAuth,
      credits,
    });
  }, [user, planTier, selectedPlanForAuth, credits]);

  const setCredits = useCallback((nextCredits: number) => {
    const safeCredits = Math.max(0, nextCredits);
    setCreditsState(safeCredits);
    setUser((prev) => (prev ? { ...prev, credits: safeCredits } : prev));
  }, []);

  const setSelectedPlanForAuth = useCallback((plan: PlanTier) => {
    setSelectedPlanForAuthState(plan);
  }, []);

  const setPlanTier = useCallback((plan: PlanTier) => {
    setPlanTierState(plan);
    setSelectedPlanForAuthState(plan);
  }, []);

  const completeAuth = useCallback(
    (userData: AuthUser, planOverride?: PlanTier) => {
      revision.current += 1;
      const resolvedPlan = userData.plan ?? planOverride ?? selectedPlanForAuth;
      setUser(userData);
      setPlanTierState(resolvedPlan);
      setSelectedPlanForAuthState(resolvedPlan);
      if (typeof userData.credits === 'number') {
        setCreditsState(Math.max(0, userData.credits));
      }
    },
    [selectedPlanForAuth]
  );

  useEffect(() => {
    const controller = new AbortController();
    const currentRevision = revision.current;
    fetch(`${API_BASE_URL}/api/auth/session`, {
      credentials: 'include',
      signal: controller.signal
    }).then(async (response) => {
      if (!response.ok) return;
      const { user: restoredUser } = await response.json() as { user: AuthUser };
      if (controller.signal.aborted || revision.current !== currentRevision) return;
      setUser((current) => current ?? restoredUser);
      setPlanTierState(restoredUser.plan ?? 'free_trial');
      setCreditsState(restoredUser.credits ?? 0);
    }).catch(() => { /* A session could not be confirmed. */ }).finally(() => {
      if (!controller.signal.aborted) setIsSessionChecking(false);
    });
    return () => controller.abort();
  }, []);

  const clearSession = useCallback((preservePlan = false) => {
    revision.current += 1;
    setUser(null);
    if (!preservePlan) {
      setPlanTierState('free_trial');
      setSelectedPlanForAuthState('free_trial');
      setCreditsState(STUDIO_LITE_PLANS.free_trial.credits.initialCredits);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!response.ok) return false;
    } catch {
      return false;
    }
    clearSession();
    return true;
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isSessionChecking,
      planTier,
      selectedPlanForAuth,
      credits,
      setCredits,
      setSelectedPlanForAuth,
      setPlanTier,
      completeAuth,
      clearSession,
      logout,
    }),
    [
      user,
      isSessionChecking,
      planTier,
      selectedPlanForAuth,
      credits,
      setCredits,
      setSelectedPlanForAuth,
      setPlanTier,
      completeAuth,
      clearSession,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export { AuthProvider, useAuth };
export default AuthContext;
