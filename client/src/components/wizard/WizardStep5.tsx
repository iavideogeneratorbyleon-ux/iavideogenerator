import { useEffect, useRef } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import { InfoPopover } from '../ui/InfoPopover/InfoPopover';
import { type LegalDocType } from '../terms-modal/TermsModal';
import { type WizardStepNumber } from './WizardContainer';
import { getPlanWizardPolicy, type PlanTier } from './wizardPlanConfig';
import { type StudioLiteDraft } from './wizardStorage';
import styles from './WizardStep5.module.css';

export type WizardStep5ErrorField = 'terms' | 'aiDisclaimer' | null;

interface WizardStep5Props {
  draft: StudioLiteDraft;
  selectedMusicKey?: string;
  categoryLabel: string;
  variantLabel?: string;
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
  errorField?: WizardStep5ErrorField;
  errorNonce?: number;
  onAcceptedTermsChange: (checked: boolean) => void;
  onAcceptedAiDisclaimerChange: (checked: boolean) => void;
  onOpenLegalDoc: (docType: LegalDocType) => void;
  onJumpToStep: (step: WizardStepNumber) => void;
}

function WizardStep5({
  draft,
  selectedMusicKey,
  categoryLabel,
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
  errorField = null,
  errorNonce = 0,
  onAcceptedTermsChange,
  onAcceptedAiDisclaimerChange,
  onOpenLegalDoc,
  onJumpToStep,
}: WizardStep5Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const policy = getPlanWizardPolicy(planTier);

  const termsRowRef = useRef<HTMLLabelElement | null>(null);
  const aiDisclaimerRowRef = useRef<HTMLLabelElement | null>(null);

  useEffect(() => {
    const activeError =
      errorField ??
      (showTermsError
        ? 'terms'
        : showAiDisclaimerError
        ? 'aiDisclaimer'
        : null);
    if (!activeError) return;

    const targetEl =
      activeError === 'terms'
        ? termsRowRef.current
        : aiDisclaimerRowRef.current;

    targetEl?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [errorField, errorNonce, showTermsError, showAiDisclaimerError]);

  const effectiveMusicKey =
    selectedMusicKey ??
    (draft as StudioLiteDraft & { selectedMusicKey?: string }).selectedMusicKey ??
    'auto_preset';

  const musicSummary =
    effectiveMusicKey === 'none'
      ? isSpanish
        ? 'Sin música'
        : 'No music'
      : effectiveMusicKey && effectiveMusicKey !== 'auto_preset'
      ? effectiveMusicKey
      : isSpanish
      ? 'Auto según preset'
      : 'Auto by preset';

  const narrationSummary =
    draft.narrationMode === 'continuous'
      ? isSpanish
        ? 'Continua (sin Hook / CTA)'
        : 'Continuous (no Hook / CTA)'
      : draft.narrationMode === 'custom'
      ? isSpanish
        ? `Personalizada${
            draft.customNarrationHook ? ` · Hook: "${draft.customNarrationHook}"` : ''
          }${draft.customOutroCta ? ` · CTA: "${draft.customOutroCta}"` : ''}`
        : `Custom${
            draft.customNarrationHook ? ` · Hook: "${draft.customNarrationHook}"` : ''
          }${draft.customOutroCta ? ` · CTA: "${draft.customOutroCta}"` : ''}`
      : isSpanish
      ? 'Intro Hook y Outro CTA'
      : 'Intro Hook & Outro CTA';

  const mediaModeSummary =
    draft.mediaMode === 'short_video_clips'
      ? isSpanish
        ? 'Video clips cortos'
        : 'Short video clips'
      : draft.mediaMode === 'image_motion'
      ? isSpanish
        ? 'Imagen + movimiento'
        : 'Image + motion'
      : isSpanish
      ? 'Escenas con movimiento'
      : 'Motion scenes';

  const subtitlesSummary = !subtitlesEnabled
    ? isSpanish
      ? 'Desactivados'
      : 'Disabled'
    : canChooseSubtitleStyle && subtitleStyle !== 'auto'
    ? subtitleStyle
    : isSpanish
    ? 'Activados (base)'
    : 'Enabled (default)';

  const aspectRatioOrientation =
    draft.aspectRatio === '9:16'
      ? isSpanish
        ? 'Vertical'
        : 'Vertical'
      : draft.aspectRatio === '1:1'
      ? isSpanish
        ? 'Cuadrado'
        : 'Square'
      : isSpanish
      ? 'Horizontal'
      : 'Landscape';

  const summaryItems: Array<{
    key: string;
    step: WizardStepNumber;
    label: string;
    value: string;
  }> = [
    {
      key: 'duration',
      step: 1,
      label: isSpanish ? '2. Duración' : '2. Duration',
      value: `${draft.durationSec}s · ${policy.defaultResolution}`,
    },
    {
      key: 'aspectRatio',
      step: 1,
      label: isSpanish ? '3. Aspect Ratio' : '3. Aspect Ratio',
      value: `${draft.aspectRatio} (${aspectRatioOrientation})`,
    },
    {
      key: 'preset',
      step: 2,
      label: isSpanish ? '4. Preset Narrativo' : '4. Narrative Preset',
      value: presetLabel || categoryLabel,
    },
    {
      key: 'visualFormat',
      step: 2,
      label: isSpanish ? '5. Formato Visual' : '5. Visual Format',
      value: visualFormatLabel,
    },
    {
      key: 'mediaMode',
      step: 3,
      label: isSpanish ? '6. Modo Visual' : '6. Visual Mode',
      value: mediaModeSummary,
    },
    {
      key: 'subtitles',
      step: 3,
      label: isSpanish ? '7. Subtítulos' : '7. Subtitles',
      value: subtitlesSummary,
    },
    {
      key: 'voice',
      step: 4,
      label: isSpanish ? '8. Voz de Narración' : '8. Narration Voice',
      value: draft.voice,
    },
    {
      key: 'music',
      step: 4,
      label: isSpanish ? '9. Música de Fondo' : '9. Background Music',
      value: musicSummary,
    },
    {
      key: 'narrationStructure',
      step: 4,
      label: isSpanish
        ? '10. Estructura Narrativa'
        : '10. Narration Structure',
      value: narrationSummary,
    },
  ];

  const termsNeedsAttention = showTermsError || errorField === 'terms';
  const disclaimerNeedsAttention =
    showAiDisclaimerError || errorField === 'aiDisclaimer';

  return (
    <div className={styles.stepStack}>
      <div className={styles.stepHeader}>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? '5. Revisión de tus 10 Opciones y Generación'
            : '5. Review Your 10 Selections & Generate'}
          <InfoPopover
            title={
              isSpanish
                ? 'Revisión final'
                : 'Final review'
            }
            text={
              isSpanish
                ? 'Puedes pulsar Editar en cualquier tarjeta para volver directo a ese paso y ajustar tu selección.'
                : 'Click Edit on any card to jump back to that step and fine-tune your selection.'
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Verifica cada parámetro antes de enviar el proyecto al pipeline de Cempa.ai.'
            : 'Verify every parameter before sending the project to the Cempa.ai pipeline.'}
        </p>
      </div>

      <div className={styles.summaryGrid}>
        {/* 1. Idea / Script (wide card) */}
        <div className={`${styles.summaryCard} ${styles.summaryCardWide}`}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {draft.mode === 'custom_script'
                ? isSpanish
                  ? '1. Guion personalizado'
                  : '1. Custom script'
                : isSpanish
                ? '1. Idea base'
                : '1. Idea prompt'}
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

        {/* 2 - 10. Individual option cards */}
        {summaryItems.map((item) => (
          <div
            key={item.key}
            className={`${styles.summaryCard} ${
              item.key === 'narrationStructure' ? styles.summaryCardWide : ''
            }`}
          >
            <div className={styles.summaryTopRow}>
              <span className={styles.summaryLabel}>{item.label}</span>
              <button
                type="button"
                onClick={() => onJumpToStep(item.step)}
                className={styles.editLinkBtn}
              >
                {isSpanish ? 'Editar' : 'Edit'}
              </button>
            </div>
            <span className={styles.summaryValue}>{item.value}</span>
          </div>
        ))}
      </div>

      <div className={styles.legalBox}>
        <label
          key={termsNeedsAttention ? `terms-err-${errorNonce}` : 'terms-ok'}
          ref={termsRowRef}
          className={`${styles.checkboxRow} ${
            termsNeedsAttention ? styles.checkboxRowError : ''
          } ${termsNeedsAttention ? styles.fieldErrorShake : ''}`}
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
          key={
            disclaimerNeedsAttention
              ? `disclaimer-err-${errorNonce}`
              : 'disclaimer-ok'
          }
          ref={aiDisclaimerRowRef}
          className={`${styles.checkboxRow} ${
            disclaimerNeedsAttention ? styles.checkboxRowError : ''
          } ${disclaimerNeedsAttention ? styles.fieldErrorShake : ''}`}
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