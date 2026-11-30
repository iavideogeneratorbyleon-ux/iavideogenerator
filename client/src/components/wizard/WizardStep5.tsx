//WizardStep5
import { useTranslation } from '../../hooks/useTranslations';
import { type LegalDocType } from '../terms-modal/TermsModal';
import { type WizardStepNumber } from './WizardContainer';
import { getPlanWizardPolicy, type PlanTier } from './wizardPlanConfig';
import { type StudioLiteDraft } from './wizardStorage';
import styles from './WizardStep5.module.css';

interface WizardStep5Props {
  draft: StudioLiteDraft;
  categoryLabel: string;
  variantLabel: string;
  presetLabel: string;
  visualFormatLabel: string;
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  planTier: PlanTier;
  isAuthenticated: boolean;
  acceptedTerms: boolean;
  acceptedAiDisclaimer: boolean;
  showTermsError: boolean;
  showAiDisclaimerError: boolean;
  onAcceptedTermsChange: (checked: boolean) => void;
  onAcceptedAiDisclaimerChange: (checked: boolean) => void;
  onOpenLegalDoc: (docType: LegalDocType) => void;
  onJumpToStep: (step: WizardStepNumber) => void;
}

function WizardStep5({
  draft,
  categoryLabel,
  variantLabel,
  presetLabel,
  visualFormatLabel,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  planTier,
  isAuthenticated,
  acceptedTerms,
  acceptedAiDisclaimer,
  showTermsError,
  showAiDisclaimerError,
  onAcceptedTermsChange,
  onAcceptedAiDisclaimerChange,
  onOpenLegalDoc,
  onJumpToStep,
}: WizardStep5Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const policy = getPlanWizardPolicy(planTier);

  const narrationSummary =
    draft.narrationMode === 'continuous'
      ? isSpanish
        ? 'Narración continua (sin Hook / CTA)'
        : 'Continuous narration (no Hook / CTA)'
      : draft.narrationMode === 'custom'
      ? isSpanish
        ? `Personalizada${
            draft.customNarrationHook ? ` · "${draft.customNarrationHook}"` : ''
          }`
        : `Custom${
            draft.customNarrationHook ? ` · "${draft.customNarrationHook}"` : ''
          }`
      : isSpanish
      ? 'Intro Hook y Outro CTA'
      : 'Intro Hook & Outro CTA';

  const mediaModeSummary =
    draft.mediaMode === 'short_video_clips'
      ? isSpanish
        ? 'Solo video clips cortos'
        : 'Short video clips only'
      : draft.mediaMode === 'image_motion'
      ? isSpanish
        ? 'Imagen con movimiento'
        : 'Image + camera motion'
      : isSpanish
      ? 'Escenas con movimiento'
      : 'Motion scenes';

  const subtitlesSummary = !subtitlesEnabled
    ? isSpanish
      ? 'Desactivados'
      : 'Disabled'
    : canChooseSubtitleStyle && subtitleStyle !== 'auto'
    ? `${isSpanish ? 'Activados' : 'Enabled'} · ${subtitleStyle}`
    : isSpanish
    ? 'Activados (estilo base)'
    : 'Enabled (default style)';

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish ? '5. Revisión y Generación' : '5. Review & Generate'}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Verifica tus parámetros antes de enviar el proyecto al pipeline de Cempa.ai.'
            : 'Review your parameters before sending the project to the Cempa.ai pipeline.'}
        </p>
      </div>

      <div className={styles.summaryGrid}>
        <div className={`${styles.summaryCard} ${styles.summaryCardWide}`}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {draft.mode === 'custom_script'
                ? isSpanish
                  ? 'Guion personalizado'
                  : 'Custom script'
                : isSpanish
                ? 'Idea base'
                : 'Idea prompt'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(1)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <p className={styles.summaryPrompt}>
            {draft.prompt.trim() ||
              (isSpanish ? '(Sin contenido ingresado)' : '(No content entered)')}
          </p>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Categoría y Preset' : 'Category & Preset'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(1)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>
            {categoryLabel} ({presetLabel})
          </span>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Variante y Formato Visual' : 'Variant & Visual Format'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(2)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>
            {variantLabel} · {visualFormatLabel}
          </span>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Narración' : 'Narration'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(3)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>{narrationSummary}</span>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Modo Visual, Formato y Duración' : 'Visual Mode, Ratio & Duration'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(3)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>
            {mediaModeSummary} · {draft.aspectRatio} · {draft.durationSec}s ·{' '}
            {policy.defaultResolution}
          </span>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Voz' : 'Voice'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(4)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>{draft.voice}</span>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {isSpanish ? 'Subtítulos' : 'Subtitles'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(4)}
              className={styles.editLinkBtn}
            >
              {isSpanish ? 'Editar' : 'Edit'}
            </button>
          </div>
          <span className={styles.summaryValue}>{subtitlesSummary}</span>
        </div>
      </div>

      <div className={styles.legalBox}>
        <label
          className={`${styles.checkboxRow} ${
            showTermsError ? styles.checkboxRowError : ''
          }`}
        >
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => onAcceptedTermsChange(e.target.checked)}
            className={styles.checkboxInput}
          />
          <span>
            {isSpanish ? 'Acepto los ' : 'I accept the '}
            <button
              type="button"
              onClick={() => onOpenLegalDoc('terms')}
              className={styles.docLinkBtn}
            >
              {isSpanish ? 'Términos de Servicio' : 'Terms of Service'}
            </button>
            {isSpanish ? ' y la ' : ' and the '}
            <button
              type="button"
              onClick={() => onOpenLegalDoc('ai_policy')}
              className={styles.docLinkBtn}
            >
              {isSpanish
                ? 'Política de Generación de Contenido con IA'
                : 'AI Content Generation Policy'}
            </button>
            .
          </span>
        </label>

        <label
          className={`${styles.checkboxRow} ${
            showAiDisclaimerError ? styles.checkboxRowError : ''
          }`}
        >
          <input
            type="checkbox"
            checked={acceptedAiDisclaimer}
            onChange={(e) => onAcceptedAiDisclaimerChange(e.target.checked)}
            className={styles.checkboxInput}
          />
          <span>
            {isSpanish
              ? 'Entiendo que el contenido generado por IA puede presentar ligeras variaciones visuales, de ritmo o de duración respecto a la estimación.'
              : 'I understand that AI-generated media may vary slightly in visuals, pacing, or duration compared to estimates.'}
          </span>
        </label>

        {!isAuthenticated && (
          <p className={styles.authHint}>
            {isSpanish
              ? 'Tu borrador quedará guardado; si aún no has iniciado sesión, te pediremos acceder antes de lanzar el render.'
              : 'Your draft is saved; if you are not signed in yet, you will be prompted to sign in before rendering.'}
          </p>
        )}
      </div>
    </div>
  );
}

export { WizardStep5 };
export default WizardStep5;
