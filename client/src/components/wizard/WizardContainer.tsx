import { useEffect, useRef, type ReactNode } from "react";
import { CempaiFlow, CempaiGlow, CempaiSurfaceAtmosphere } from "../ui/CempaiAtmosphere/CempaiAtmosphere";
import WizardValidationAlert from "../ui/wizard-validation-alert/WizardValidationAlert";
import styles from "./WizardContainer.module.css";

type StepId = number | string;

export interface WizardPresentation<Step extends StepId> {
  title: string;
  brandLabel: string;
  stepsLabel: string;
  steps: readonly { id: Step; label: string }[];
  formatCounter: (position: number, total: number, stepLabel: string) => string;
  backLabel: string;
  nextLabel: string;
  finalActionLabel: string;
  footerHint?: string;
}

interface WizardContainerProps<Step extends StepId> {
  currentStep: Step;
  presentation: WizardPresentation<Step>;
  planLabel?: string;
  isProcessing?: boolean;
  validationMessage?: string;
  validationAlertKey?: number;
  onDismissValidation?: () => void;
  onSelectStep: (step: Step) => void;
  onBack: () => void;
  onNextOrGenerate: () => void;
  children: ReactNode;
}

function WizardContainer<Step extends StepId>({
  currentStep,
  presentation,
  planLabel,
  isProcessing = false,
  validationMessage = "",
  validationAlertKey = 0,
  onDismissValidation,
  onSelectStep,
  onBack,
  onNextOrGenerate,
  children,
}: WizardContainerProps<Step>) {
  const { steps } = presentation;
  const activeIndex = steps.findIndex(step => step.id === currentStep);
  const activeItem = steps[activeIndex];
  const isLastStep = activeItem !== undefined && activeIndex === steps.length - 1;
  const stepNavRef = useRef<HTMLElement>(null);
  const activeStepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const nav = stepNavRef.current;
    const tab = activeStepRef.current;
    if (!nav || !tab || nav.scrollWidth <= nav.clientWidth) return;

    const left = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nav.scrollTo({ left: Math.max(0, left), behavior: reducedMotion ? "auto" : "smooth" });
  }, [currentStep, steps]);

  return (
    <section className={styles.wizardFrame} aria-label={presentation.title}>
      <div className={styles.topHeader}>
        <CempaiGlow intensity="low" />
        <CempaiFlow intensity="low" />
        <div className={styles.brandMeta}>
          <span className={styles.brandMark}>
            <span aria-hidden="true">✦</span>
            <span>{presentation.brandLabel}</span>
          </span>
          {activeItem && (
            <span className={styles.stepCounter}>
              {presentation.formatCounter(activeIndex + 1, steps.length, activeItem.label)}
            </span>
          )}
        </div>
        {planLabel && <span className={styles.planBadge}>{planLabel}</span>}
      </div>

      <nav ref={stepNavRef} className={styles.stepNav} aria-label={presentation.stepsLabel}>
        {steps.map((step, index) => {
          const isActive = index === activeIndex;
          const isCompleted = index < activeIndex;

          return (
            <button
              key={step.id}
              ref={isActive ? activeStepRef : undefined}
              type="button"
              disabled={isProcessing || index > activeIndex}
              aria-current={isActive ? "step" : undefined}
              onClick={() => onSelectStep(step.id)}
              className={`${styles.stepTab} ${isActive ? styles.stepTabActive : ""} ${
                isCompleted ? styles.stepTabCompleted : ""
              }`}
            >
              <span className={styles.stepIndex}>{isCompleted ? "✓" : index + 1}</span>
              <span className={styles.stepLabel}>{step.label}</span>
            </button>
          );
        })}
      </nav>

      <div className={styles.stepBody}>
        <CempaiSurfaceAtmosphere />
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
          {!isProcessing && !isLastStep && activeItem && (
            <h2 className={styles.stepTitle}>{activeItem.label}</h2>
          )}
          {children}
        </div>
      </div>

      {!isProcessing && (
        <footer className={styles.footerBar}>
          {presentation.footerHint && <span className={styles.footerHint}>{presentation.footerHint}</span>}
          <div className={styles.footerActions}>
            <button type="button" onClick={onBack} className={styles.backButton}>
              {presentation.backLabel}
            </button>
            <button
              type="button"
              onClick={onNextOrGenerate}
              disabled={!activeItem}
              className={isLastStep ? styles.generateButton : styles.nextButton}
            >
              {isLastStep ? presentation.finalActionLabel : presentation.nextLabel}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}

export { WizardContainer, type WizardContainerProps };
export default WizardContainer;
