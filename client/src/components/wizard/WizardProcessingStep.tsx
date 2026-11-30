import { useTranslation } from '../../hooks/useTranslations';
import { type StudioLiteDraft } from './wizardStorage';
import styles from './WizardProcessingStep.module.css';

interface WizardProcessingStepProps {
  draft: StudioLiteDraft;
  voiceLabel: string;
  onCancel: () => void;
}

function WizardProcessingStep({
  draft,
  voiceLabel,
  onCancel,
}: WizardProcessingStepProps) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';

  return (
    <div className={styles.processingBox} role="status" aria-live="polite">
      <div className={styles.topRow}>
        <div className={styles.spinner} aria-hidden="true" />
        <div>
          <h2 className={styles.title}>
            {isSpanish
              ? 'Generando tu proyecto en Cempa.ai...'
              : 'Generating your Cempa.ai project...'}
          </h2>
          <p className={styles.subtitle}>
            {isSpanish
              ? 'Estamos orquestando guion, narración, escenas visuales y montaje.'
              : 'Orchestrating script, voiceover, visual scenes, and assembly.'}
          </p>
        </div>
      </div>

      <div className={styles.metaSummary}>
        <span className={styles.metaChip}>{draft.presetVariant}</span>
        <span className={styles.metaChip}>{draft.visualFormatId}</span>
        <span className={styles.metaChip}>{draft.narrationMode}</span>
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
          {isSpanish ? 'Ocultar estado en curso' : 'Dismiss status view'}
        </button>
      </div>
    </div>
  );
}

export { WizardProcessingStep };
export default WizardProcessingStep;
