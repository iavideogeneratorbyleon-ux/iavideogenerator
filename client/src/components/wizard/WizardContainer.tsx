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
  { step: 1, en: "Idea & Script", es: "Idea y Guion" },
  { step: 2, en: "Narrative Preset", es: "Preset Narrativo" },
  { step: 3, en: "Visual Format", es: "Formato Visual" },
  { step: 4, en: "Voice & Format", es: "Voz y Formato" },
  { step: 5, en: "Review & Generate", es: "Revisar y Generar" },
];

function WizardContainer({
  currentStep,
  planLabel,
  isProcessing = false,
  canAdvance = true,
  validationMessage = "",
  validationAlertKey = 0,
  onDismissValidation,
  onSelectStep,
  onBack,
  onNextOrGenerate,
  children,
}: WizardContainerProps) {
  const { language } = useTranslation();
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
      aria-label={isSpanish ? "Asistente Studio Lite" : "Studio Lite Wizard"}
    >
      <div className={styles.topHeader}>
        <div className={styles.brandMeta}>
          <span className={styles.brandMark}>
            <span aria-hidden="true">✦</span>
            <span>CEMPA · STUDIO LITE</span>
          </span>
          <span className={styles.stepCounter}>
            {isSpanish
              ? `Paso ${currentStep} de 5 · ${activeItem.es}`
              : `Step ${currentStep} of 5 · ${activeItem.en}`}
          </span>
        </div>

        {planLabel && <span className={styles.planBadge}>{planLabel}</span>}
      </div>

      <nav
        ref={stepNavRef}
        className={styles.stepNav}
        aria-label={isSpanish ? "Pasos del asistente" : "Wizard steps"}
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
        {children}
      </div>

      {!isProcessing && (
        <footer className={styles.footerBar}>
          <span className={styles.footerHint}>
            {isSpanish
              ? "Tus cambios se guardan automáticamente en tu borrador."
              : "Your selections are saved automatically in your draft."}
          </span>

          <div className={styles.footerActions}>
            <button
              type="button"
              onClick={onBack}
              disabled={isProcessing}
              className={styles.backButton}
            >
              {isSpanish ? "Atrás" : "Back"}
            </button>

            <button
              type="button"
              onClick={onNextOrGenerate}
              disabled={isProcessing}
              className={isLastStep ? styles.generateButton : styles.nextButton}
            >
              {isLastStep
                ? isSpanish
                  ? "Generar Video"
                  : "Generate Video"
                : isSpanish
                ? "Siguiente"
                : "Next"}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}

export { WizardContainer, type WizardContainerProps };
export default WizardContainer;