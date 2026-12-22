import { getTranslations } from "../../i18n";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import WizardValidationAlert from "../../components/ui/wizard-validation-alert/WizardValidationAlert";
import styles from "./WizardContainer.module.css";

export type WizardStepNumber = 1 | 2 | 3 | 4 | 5;

interface WizardContainerProps {
  currentStep: WizardStepNumber;
  planLabel?: string;
  isProcessing?: boolean;
  canAdvance?: boolean;
  validationMessage?: string;
  validationAlertKey?: number;
  onDismissValidation?: () => void;
  onSelectStep: (step: WizardStepNumber) => void;
  onBack: () => void;
  onNextOrGenerate: () => void;
  children: ReactNode;
}

const STEP_ITEMS: Array<{
  step: WizardStepNumber;
  en: string;
  es: string;
}> = [
  { step: 1, en: getTranslations('en').uiText.wizardContainer.yourStory, es: getTranslations('es').uiText.wizardContainer.yourStory },
  { step: 2, en: getTranslations('en').uiText.wizardContainer.narrativeDirection, es: getTranslations('es').uiText.wizardContainer.narrativeDirection },
  { step: 3, en: getTranslations('en').uiText.wizardContainer.visualDirection, es: getTranslations('es').uiText.wizardContainer.visualDirection },
  { step: 4, en: getTranslations('en').uiText.wizardContainer.audioFinishing, es: getTranslations('es').uiText.wizardContainer.audioFinishing },
  { step: 5, en: getTranslations('en').uiText.wizardContainer.reviewGenerate, es: getTranslations('es').uiText.wizardContainer.reviewGenerate },
];

function WizardContainer({
  currentStep,
  planLabel,
  isProcessing = false,
  validationMessage = "",
  validationAlertKey = 0,
  onDismissValidation,
  onSelectStep,
  onBack,
  onNextOrGenerate,
  children,
}: WizardContainerProps) {
  const {  language, t } = useTranslation();
  const isSpanish = language === "es";
  const isLastStep = currentStep === 5;
  const activeItem =
    STEP_ITEMS.find((item) => item.step === currentStep) ?? STEP_ITEMS[0];

  const stepNavRef = useRef<HTMLElement | null>(null);
  const stepTabRefs = useRef<Partial<Record<WizardStepNumber, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.innerWidth > 640) return;

    const navEl = stepNavRef.current;
    const activeTabEl = stepTabRefs.current[currentStep];
    if (!navEl || !activeTabEl) return;

    const targetScrollLeft =
      activeTabEl.offsetLeft - (navEl.clientWidth - activeTabEl.clientWidth) / 2;

    navEl.scrollTo({
      left: Math.max(0, targetScrollLeft),
      behavior: "smooth",
    });
  }, [currentStep]);

  return (
    <section
      className={styles.wizardFrame}
      aria-label={t.uiText.wizardContainer.studioLiteWizard}
    >
      <div className={styles.topHeader}>
        <div className={styles.brandMeta}>
          <span className={styles.brandMark}>
            <span aria-hidden="true">✦</span>
            <span>{t.uiText.wizardContainer.cempaStudioLite}</span>
          </span>
          <span className={styles.stepCounter}>
            {t.uiText.wizardContainer.stepOf5.replace('{0}', () => String(currentStep)).replace('{1}', () => String(activeItem[language]))}
          </span>
        </div>

        {planLabel && <span className={styles.planBadge}>{planLabel}</span>}
      </div>

      <nav
        ref={stepNavRef}
        className={styles.stepNav}
        aria-label={t.uiText.wizardContainer.wizardSteps}
      >
        {STEP_ITEMS.map((item) => {
          const isActive = item.step === currentStep;
          const isCompleted = item.step < currentStep;
          const isClickable = !isProcessing && item.step <= currentStep;

          return (
            <button
              key={item.step}
              ref={(el) => {
                stepTabRefs.current[item.step] = el;
              }}
              type="button"
              disabled={!isClickable}
              aria-current={isActive ? "step" : undefined}
              onClick={() => onSelectStep(item.step)}
              className={`${styles.stepTab} ${
                isActive ? styles.stepTabActive : ""
              } ${isCompleted ? styles.stepTabCompleted : ""}`}
            >
              <span className={styles.stepIndex}>
                {isCompleted ? "✓" : item.step}
              </span>
              <span className={styles.stepLabel}>
                {isSpanish ? item.es : item.en}
              </span>
            </button>
          );
        })}
      </nav>

      <div className={styles.stepBody}>
        {validationMessage && onDismissValidation && (
          <div className={styles.alertSlot}>
            <WizardValidationAlert
              message={validationMessage}
              alertKey={validationAlertKey}
              onDismiss={onDismissValidation}
            />
          </div>
        )}
        <div className={styles.stepSections}>
          {!isProcessing && !isLastStep && (
            <h2 className={styles.stepTitle}>{activeItem[language]}</h2>
          )}
          {children}
        </div>
      </div>

      {!isProcessing && (
        <footer className={styles.footerBar}>
          <span className={styles.footerHint}>
            {t.uiText.wizardContainer.yourSelectionsAreSavedAutomaticallyInYour}
          </span>

          <div className={styles.footerActions}>
            <button
              type="button"
              onClick={onBack}
              disabled={isProcessing}
              className={styles.backButton}
            >
              {t.uiText.wizardContainer.back}
            </button>

            <button
              type="button"
              onClick={onNextOrGenerate}
              disabled={isProcessing}
              className={isLastStep ? styles.generateButton : styles.nextButton}
            >
              {isLastStep
                ? t.uiText.wizardContainer.generateVideo
                : t.uiText.wizardContainer.next}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}

export { WizardContainer, type WizardContainerProps };
export default WizardContainer;