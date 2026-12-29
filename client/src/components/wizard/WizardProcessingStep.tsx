import { useTranslation } from '../../hooks/useTranslations';
import { type StudioLiteDraft } from './wizardStorage';
import styles from './WizardProcessingStep.module.css';

interface WizardProcessingStepProps {
  draft: StudioLiteDraft;
  voiceLabel: string;
  visualFormatLabel: string;
  onCancel: () => void;
}

function WizardProcessingStep({
  draft,
  voiceLabel,
  visualFormatLabel,
  onCancel,
}: WizardProcessingStepProps) {
  const { t } = useTranslation();
  const narrationLabels = {
    hook_and_cta: t.uiText.wizardStep4.introHookOutroCta,
    continuous: t.uiText.wizardStep4.continuousNoHookCta,
    custom: t.uiText.wizardStep4.customHookOutroCta
  };

  return (
    <div className={styles.processingBox} role="status" aria-live="polite">
      <div className={styles.topRow}>
        <div className={styles.spinner} aria-hidden="true" />
        <div>
          <h2 className={styles.title}>
            {t.uiText.wizardProcessingStep.generatingYourCempaAiProject}
          </h2>
          <p className={styles.subtitle}>
            {t.uiText.wizardProcessingStep.orchestratingScriptVoiceoverVisualScenesAndAssembly}
          </p>
        </div>
      </div>

      <div className={styles.metaSummary}>
        <span className={styles.metaChip}>{visualFormatLabel}</span>
        <span className={styles.metaChip}>{Object.entries(narrationLabels)
          .find(([mode]) => mode === draft.narrationMode)?.[1] ?? t.uiText.narrationControls.invalid}</span>
        <span className={styles.metaChip}>
          {draft.aspectRatio} · {draft.durationSec}s
        </span>
        <span className={styles.metaChip}>{voiceLabel}</span>
      </div>

      <div className={styles.actionsRow}>
        <button
          type="button"
          onClick={onCancel}
          className={styles.cancelBtn}
        >
          {t.uiText.wizardProcessingStep.dismissStatusView}
        </button>
      </div>
    </div>
  );
}

export { WizardProcessingStep };
export default WizardProcessingStep;
