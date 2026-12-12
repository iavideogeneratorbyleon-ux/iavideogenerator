import { getTranslations } from "../../i18n";
import { useEffect, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import { normalizePlanTier } from '../wizard/wizardPlanConfig';
import { type PlanTier } from '../wizard/wizardStorage';
import styles from './UpgrateModal.module.css';

export interface PlanOptionItem {
  id: PlanTier;
  badge: { en: string; es: string };
  title: { en: string; es: string };
  price: { en: string; es: string };
  description: { en: string; es: string };
  highlight: { en: string; es: string };
}

interface UpgrateModalProps {
  isOpen: boolean;
  initialPlan?: PlanTier;
  onClose: () => void;
  onSelectPlanAndAuth: (plan: PlanTier) => void;
}

const DEFAULT_PLANS: PlanOptionItem[] = [
  {
    id: 'free_trial',
    badge: { en: getTranslations('en').uiText.upgrateModal.starter, es: getTranslations('es').uiText.upgrateModal.starter },
    title: { en: getTranslations('en').uiText.upgrateModal.freeTrial, es: getTranslations('es').uiText.upgrateModal.freeTrial },
    price: { en: getTranslations('en').uiText.upgrateModal.text50Credits, es: getTranslations('es').uiText.upgrateModal.text50Credits },
    description: {
      en: getTranslations('en').uiText.upgrateModal.exploreCempaAiAcrossCorePresetsVisual,
      es: getTranslations('es').uiText.upgrateModal.exploreCempaAiAcrossCorePresetsVisual,
    },
    highlight: {
      en: getTranslations('en').uiText.upgrateModal.text50StarterCredits30Video,
      es: getTranslations('es').uiText.upgrateModal.text50StarterCredits30Video,
    },
  },
  {
    id: 'pay_per_video',
    badge: { en: getTranslations('en').uiText.upgrateModal.flexible, es: getTranslations('es').uiText.upgrateModal.flexible },
    title: { en: getTranslations('en').uiText.upgrateModal.payPerVideo, es: getTranslations('es').uiText.upgrateModal.payPerVideo },
    price: { en: getTranslations('en').uiText.upgrateModal.perVideo, es: getTranslations('es').uiText.upgrateModal.perVideo },
    description: {
      en: getTranslations('en').uiText.upgrateModal.generateVideosOnDemandWithCustomScripts,
      es: getTranslations('es').uiText.upgrateModal.generateVideosOnDemandWithCustomScripts,
    },
    highlight: {
      en: getTranslations('en').uiText.upgrateModal.customScriptAllStyles,
      es: getTranslations('es').uiText.upgrateModal.customScriptAllStyles,
    },
  },
  {
    id: 'pro',
    badge: { en: getTranslations('en').uiText.upgrateModal.popular, es: getTranslations('es').uiText.upgrateModal.popular },
    title: { en: getTranslations('en').uiText.upgrateModal.pro, es: getTranslations('es').uiText.upgrateModal.pro },
    price: { en: getTranslations('en').uiText.upgrateModal.monthly, es: getTranslations('es').uiText.upgrateModal.monthly },
    description: {
      en: getTranslations('en').uiText.upgrateModal.fullCreativeControlAcrossPresetsVisualFormats,
      es: getTranslations('es').uiText.upgrateModal.fullCreativeControlAcrossPresetsVisualFormats,
    },
    highlight: {
      en: getTranslations('en').uiText.upgrateModal.fullStudioAccess,
      es: getTranslations('es').uiText.upgrateModal.fullStudioAccess,
    },
  },
  {
    id: 'unlimited',
    badge: { en: getTranslations('en').uiText.upgrateModal.studio, es: getTranslations('es').uiText.upgrateModal.studio },
    title: { en: getTranslations('en').uiText.upgrateModal.unlimited, es: getTranslations('es').uiText.upgrateModal.unlimited },
    price: { en: getTranslations('en').uiText.upgrateModal.unlimited, es: getTranslations('es').uiText.upgrateModal.unlimited },
    description: {
      en: getTranslations('en').uiText.upgrateModal.continuousProductionCapacityWithoutCreditBottlenecksFor,
      es: getTranslations('es').uiText.upgrateModal.continuousProductionCapacityWithoutCreditBottlenecksFor,
    },
    highlight: {
      en: getTranslations('en').uiText.upgrateModal.unlimitedVideoCreation,
      es: getTranslations('es').uiText.upgrateModal.unlimitedVideoCreation,
    },
  },
];

function UpgrateModal({
  isOpen,
  initialPlan = 'free_trial',
  onClose,
  onSelectPlanAndAuth,
}: UpgrateModalProps) {
  const { t, language } = useTranslation();
  const lang = language === 'es' ? 'es' : 'en';
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>(
    normalizePlanTier(initialPlan)
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedPlan(normalizePlanTier(initialPlan));
    }
  }, [initialPlan, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label={
        t.uiText.upgrateModal.plansAndAccountAccess
      }
    >
      <div className={styles.panel}>
        <div className={styles.topBar}>
          <div>
            <span className={styles.kicker}>{t.uiText.upgrateModal.cempaAiPlans}</span>
            <h2 className={styles.heading}>
              {t.uiText.upgrateModal.selectAPlanOnCempaAi}
            </h2>
            <p className={styles.lead}>
              {t.uiText.upgrateModal.chooseThePlanThatFitsYourWorkflow}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={styles.closeButton}
          >
            ✕ {t.common.cancel}
          </button>
        </div>

        <div className={styles.plansGrid}>
          {DEFAULT_PLANS.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlan(plan.id)}
                className={`${styles.planCard} ${
                  isSelected ? styles.planCardSelected : ''
                }`}
              >
                <div>
                  <span className={styles.planTag}>{plan.badge[lang]}</span>
                  <h3 className={styles.planTitle}>{plan.title[lang]}</h3>
                  <div className={styles.planPrice}>{plan.price[lang]}</div>
                  <p className={styles.planDesc}>{plan.description[lang]}</p>
                </div>

                <div className={styles.planFeature}>{plan.highlight[lang]}</div>
              </button>
            );
          })}
        </div>

        <div className={styles.bottomBar}>
          <button
            type="button"
            onClick={onClose}
            className={styles.cancelAction}
          >
            {t.common.back}
          </button>

          <button
            type="button"
            onClick={() => onSelectPlanAndAuth(selectedPlan)}
            className={styles.confirmAction}
          >
            {t.uiText.upgrateModal.continueWithAccount}
          </button>
        </div>
      </div>
    </div>
  );
}

export { UpgrateModal, DEFAULT_PLANS, type UpgrateModalProps };
export default UpgrateModal;
