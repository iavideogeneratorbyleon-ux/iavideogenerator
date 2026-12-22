import { getStudioLiteSubtitleOption, isStudioLiteSubtitleStyle } from "../../config/subtitleStyles";
import { useEffect, useRef } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import { InfoPopover } from '../ui/InfoPopover/InfoPopover';
import { type LegalDocType } from '../terms-modal/TermsModal';
import { type WizardStepNumber } from './WizardContainer';
import { type ResolutionOption, type PlanTier } from './wizardPlanConfig';
import { type StudioLiteDraft } from './wizardStorage';
import styles from './WizardStep5.module.css';

export type WizardStep5ErrorField = 'terms' | 'aiDisclaimer' | null;

interface WizardStep5Props {
  draft: StudioLiteDraft;
  selectedMusicKey?: string;
  musicLabel?: string;
  voiceLabel?: string;
  resolution: ResolutionOption;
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
  musicLabel,
  voiceLabel,
  resolution,
  categoryLabel,
  presetLabel,
  visualFormatLabel,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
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
  const { language, t } = useTranslation();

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
    ['none', 'no_music'].includes(effectiveMusicKey)
      ? t.wizardContract.reviewText24
      : effectiveMusicKey && !['auto_preset', 'auto_mix'].includes(effectiveMusicKey)
      ? musicLabel || effectiveMusicKey
      : t.wizardContract.reviewText25;

  const narrationSummary =
    draft.narrationMode === 'continuous'
      ? t.wizardContract.reviewText26
      : draft.narrationMode === 'custom'
      ? `${t.wizardContract.customNarration}${
          draft.customNarrationHook ? ` · Hook: "${draft.customNarrationHook}"` : ''
        }${draft.customOutroCta ? ` · CTA: "${draft.customOutroCta}"` : ''}`
      : t.wizardContract.reviewText27;

  const mediaModeSummary =
    draft.mediaMode === 'short_video_clips'
      ? t.wizardContract.reviewText28
      : draft.mediaMode === 'image_motion'
      ? t.wizardContract.reviewText29
      : t.wizardContract.reviewText30;

  const subtitlesSummary = !subtitlesEnabled || subtitleStyle === 'none'
    ? t.wizardContract.disabled
    : canChooseSubtitleStyle && isStudioLiteSubtitleStyle(subtitleStyle)
      ? getStudioLiteSubtitleOption(subtitleStyle).label[language]
      : t.wizardContract.autoLabel;

  const aspectRatioOrientation =
    draft.aspectRatio === '9:16'
      ? t.wizardContract.reviewText31
      : draft.aspectRatio === '1:1'
      ? t.wizardContract.reviewText32
      : t.wizardContract.reviewText33;

  const summaryItems: Array<{
    key: string;
    step: WizardStepNumber;
    label: string;
    value: string;
  }> = [
    {
      key: 'duration',
      step: 1,
      label: t.wizardContract.reviewText34,
      value: `${draft.durationSec}s · ${resolution}`,
    },
    {
      key: 'preset',
      step: 2,
      label: t.wizardContract.reviewText36,
      value: presetLabel || categoryLabel,
    },
    {
      key: 'narrationStructure',
      step: 2,
      label: t.wizardContract.reviewText42,
      value: narrationSummary,
    },
    {
      key: 'aspectRatio',
      step: 3,
      label: t.wizardContract.reviewText35,
      value: `${draft.aspectRatio} (${aspectRatioOrientation})`,
    },
    {
      key: 'visualFormat',
      step: 3,
      label: t.wizardContract.reviewText37,
      value: visualFormatLabel,
    },
    {
      key: 'mediaMode',
      step: 3,
      label: t.wizardContract.reviewText38,
      value: mediaModeSummary,
    },
    {
      key: 'voice',
      step: 4,
      label: t.wizardContract.reviewText40,
      value: voiceLabel || draft.voice,
    },
    {
      key: 'music',
      step: 4,
      label: t.wizardContract.reviewText41,
      value: musicSummary,
    },
    {
      key: 'subtitles',
      step: 4,
      label: t.wizardContract.reviewText39,
      value: subtitlesSummary,
    },
  ];

  const termsNeedsAttention = showTermsError || errorField === 'terms';
  const disclaimerNeedsAttention =
    showAiDisclaimerError || errorField === 'aiDisclaimer';

  return (
    <div className={styles.stepStack}>
      <div className={styles.stepHeader}>
        <h2 className={styles.stepTitle}>
          {t.uiText.wizardContainer.reviewGenerate}
          <InfoPopover
            title={
              t.wizardContract.reviewText44
            }
            text={
              t.wizardContract.reviewText45
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {t.wizardContract.reviewText46}
        </p>
      </div>

      <div className={styles.summaryGrid}>
        {/* 1. Idea / Script (wide card) */}
        <div className={`${styles.summaryCard} ${styles.summaryCardWide}`}>
          <div className={styles.summaryTopRow}>
            <span className={styles.summaryLabel}>
              {draft.mode === 'custom_script'
                ? t.wizardContract.reviewText47
                : t.wizardContract.reviewText48}
            </span>
            <button
              type="button"
              onClick={() => onJumpToStep(1)}
              className={styles.editLinkBtn}
            >
              {t.wizardContract.reviewText49}
            </button>
          </div>
          <p className={styles.summaryPrompt}>
            {draft.prompt.trim() ||
              (t.wizardContract.reviewText50)}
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
                {t.wizardContract.reviewText51}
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
            {t.wizardContract.reviewText52}
            <button
              type="button"
              onClick={() => onOpenLegalDoc('terms')}
              className={styles.docLinkBtn}
            >
              {t.wizardContract.reviewText53}
            </button>
            {t.wizardContract.reviewText54}
            <button
              type="button"
              onClick={() => onOpenLegalDoc('ai_policy')}
              className={styles.docLinkBtn}
            >
              {t.wizardContract.reviewText55}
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
            {t.wizardContract.reviewText56}
          </span>
        </label>

        {!isAuthenticated && (
          <p className={styles.authHint}>
            {t.wizardContract.reviewText57}
          </p>
        )}
      </div>
    </div>
  );
}

export { WizardStep5 };
export default WizardStep5;