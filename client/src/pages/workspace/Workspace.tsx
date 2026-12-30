import { getAuthError } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../hooks/useTranslations';
import UpgrateModal from '../../components/upgrate-modal/UpgrateModal';
import { CempaiSurfaceAtmosphere } from '../../components/ui/CempaiAtmosphere/CempaiAtmosphere';
import StudioLiteWorkspaceWizard from '../../components/wizard/StudioLiteWorkspaceWizard';
import RouteErrorPage from '../route-error/RouteErrorPage';
import {
  getPlanWizardPolicy,
  normalizePlanTier,
} from '../../components/wizard/wizardPlanConfig';
import {
  type PlanTier,
  type StudioLiteDraft,
} from '../../components/wizard/wizardStorage';
import type { AppRouteId } from '../../navigation/appRoutes';
import type { CompletedGenerationResult } from '../dashboard/Dashboard';
import styles from './Workspace.module.css';

interface WorkspaceProps {
  activeRoute: AppRouteId;
  initialPrompt?: string;
  onGoToStudioLite: () => void;
  onGoToDashboard: () => void;
  onGoToLanding: () => void;
  onRequireAuthFromWizard?: (draft: StudioLiteDraft, sessionExpired?: boolean) => void;
  onCreditsChange?: (credits: number) => void;
}

export default function Workspace({
  activeRoute,
  initialPrompt = '',
  onGoToStudioLite,
  onGoToDashboard,
  onGoToLanding,
  onRequireAuthFromWizard,
  onCreditsChange,
}: WorkspaceProps) {
  const {
    user,
    isAuthenticated,
    planTier,
    credits,
    setCredits: setAuthCredits,
    setPlanTier,
    setSelectedPlanForAuth,
  } = useAuth();
  const { language, t } = useTranslation();
  const isEn = language === 'en';

  const normalizedPlan = normalizePlanTier(planTier);
  const planPolicy = getPlanWizardPolicy(normalizedPlan);

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [creditNotice, setCreditNotice] = useState<{
    type: 'info' | 'warning';
    text: string;
  } | null>(null);

  const syncCredits = useCallback(
    (nextCredits: number) => {
      const safeCredits = Math.max(0, nextCredits);
      setAuthCredits(safeCredits);
      onCreditsChange?.(safeCredits);
    },
    [onCreditsChange, setAuthCredits]
  );

  useEffect(() => {
    const userCredits = (user as { credits?: number } | null)?.credits;
    if (typeof userCredits === 'number' && userCredits !== credits) {
      syncCredits(userCredits);
    } else if (
      !isAuthenticated &&
      normalizedPlan === 'free_trial' &&
      credits !== planPolicy.initialCredits
    ) {
      syncCredits(planPolicy.initialCredits);
    }
  }, [
    credits,
    isAuthenticated,
    normalizedPlan,
    planPolicy.initialCredits,
    syncCredits,
    user,
  ]);

  const handleSelectPlanInModal = (plan: PlanTier) => {
    const nextTier = normalizePlanTier(plan);
    const nextPolicy = getPlanWizardPolicy(nextTier);
    setPlanTier(nextTier);
    setSelectedPlanForAuth(nextTier);
    if (nextTier === 'free_trial' && credits < nextPolicy.initialCredits) {
      syncCredits(nextPolicy.initialCredits);
    }
    setCreditNotice(null);
    setIsUpgradeModalOpen(false);
  };

  const handleWizardRequireAuth = (draft: StudioLiteDraft, sessionExpired?: boolean) => {
    if (onRequireAuthFromWizard) {
      onRequireAuthFromWizard(draft, sessionExpired);
      return;
    }
    setIsUpgradeModalOpen(true);
  };

  const handleGenerationCompleted = (result: CompletedGenerationResult) => {
    if (typeof result.creditsRemaining === 'number') syncCredits(result.creditsRemaining);
    onGoToDashboard();
  };

  return (
    <div className={styles.workspacePage}>
      <main className={styles.workspaceContainer}>
        <CempaiSurfaceAtmosphere variant="workspace" />
        {creditNotice && (
          <div
            className={`${styles.noticeBanner} ${
              creditNotice.type === 'warning' ? styles.noticeWarning : ''
            }`}
            role="status"
          >
            <p className={styles.noticeText}>{creditNotice.text}</p>
            {creditNotice.type === 'warning' && (
              <button
                type="button"
                className={styles.noticeActionBtn}
                onClick={() => setIsUpgradeModalOpen(true)}
              >
                {t.wizardContract.seePlans}
              </button>
            )}
          </div>
        )}

        {activeRoute === 'studio-lite' ? (
          <StudioLiteWorkspaceWizard
            initialPrompt={initialPrompt}
            onRequireAuth={handleWizardRequireAuth}
            onGenerationCompleted={handleGenerationCompleted}
            onInsufficientCredits={(remaining) => {
              syncCredits(remaining);
              const text = getAuthError(language, 'INSUFFICIENT_GENERATION_CREDITS');
              if (text) setCreditNotice({ type: 'warning', text });
              setIsUpgradeModalOpen(true);
            }}
            onBackToDashboard={onGoToDashboard}
          />
        ) : (
          <RouteErrorPage
            routeId={activeRoute}
            isEn={isEn}
            onGoToStudio={onGoToStudioLite}
            onGoToLanding={onGoToLanding}
          />
        )}
      </main>

      <UpgrateModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        onSelectPlanAndAuth={handleSelectPlanInModal}
      />
    </div>
  );
}
