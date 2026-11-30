//WizardStep4
import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import {
  VOICE_OPTIONS,
  type SubtitleStyleOptionItem,
} from './StudioLiteWorkspaceWizard';
import { getPlanWizardPolicy, type PlanTier } from './wizardPlanConfig';
import styles from './WizardStep4.module.css';

interface WizardStep4Props {
  voice: string;
  planTier: PlanTier;
  promptText: string;
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  subtitleStyles: SubtitleStyleOptionItem[];
  onVoiceChange: (voice: string) => void;
  onSubtitlesEnabledChange: (enabled: boolean) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

function VoiceAvatar({
  voiceId,
  voiceName,
}: {
  voiceId: string;
  voiceName: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`/images/wizard/voices/${voiceId}.png`}
        alt={voiceName}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={styles.voiceAvatar}
      />
    );
  }

  const initials = voiceName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <span className={styles.voiceAvatarFallback} aria-hidden="true">
      {initials || 'V'}
    </span>
  );
}

function WizardStep4({
  voice,
  planTier,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  subtitleStyles,
  onVoiceChange,
  onSubtitlesEnabledChange,
  onSubtitleStyleChange,
}: WizardStep4Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const lang: 'es' | 'en' = isSpanish ? 'es' : 'en';
  const policy = getPlanWizardPolicy(planTier);

  const voicesForLanguage = VOICE_OPTIONS.filter((v) => v.language === lang);

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish ? '4. Voz y Subtítulos' : '4. Voice & Subtitles'}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Elige visualmente la voz para tu idioma y ajusta los subtítulos.'
            : 'Visually choose the voice for your language and configure subtitles.'}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish
            ? `Voces disponibles (${lang.toUpperCase()})`
            : `Available voices (${lang.toUpperCase()})`}
        </h3>

        <div className={styles.voiceGrid}>
          {voicesForLanguage.map((item) => {
            const isLocked = item.tier === 'pro' && !policy.allowProVoices;
            const isSelected = voice === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isLocked}
                onClick={() => onVoiceChange(item.id)}
                className={`${styles.voiceCard} ${
                  isSelected ? styles.voiceCardSelected : ''
                } ${isLocked ? styles.voiceCardLocked : ''}`}
              >
                <div className={styles.voiceTopRow}>
                  <div className={styles.voiceIdentity}>
                    <VoiceAvatar
                      voiceId={item.id}
                      voiceName={item.voiceName}
                    />
                    <span className={styles.voiceName}>
                      {isLocked ? '🔒 ' : ''}
                      {item.voiceName}
                    </span>
                  </div>
                  <span className={styles.tierBadge}>
                    {item.tier === 'pro' ? 'PRO' : 'FREE'}
                  </span>
                </div>
                <span className={styles.voiceProfile}>{item.profile}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Subtítulos' : 'Subtitles'}
        </h3>

        <div className={styles.subtitlesCard}>
          <label className={styles.toggleRow}>
            <div>
              <div className={styles.toggleTitle}>
                {isSpanish
                  ? 'Incluir subtítulos en el video'
                  : 'Include video subtitles'}
              </div>
              <p className={styles.toggleDesc}>
                {isSpanish
                  ? 'Genera subtítulos sincronizados con la narración.'
                  : 'Generates captions synchronized with the narration.'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={subtitlesEnabled}
              onChange={(e) => onSubtitlesEnabledChange(e.target.checked)}
              className={styles.toggleCheckbox}
            />
          </label>

          {subtitlesEnabled && canChooseSubtitleStyle && (
            <div className={styles.sectionBlock}>
              <label
                htmlFor="wizard-subtitle-style"
                className={styles.toggleTitle}
              >
                {isSpanish
                  ? 'Estilo tipográfico de subtítulos'
                  : 'Subtitle typography style'}
              </label>
              <select
                id="wizard-subtitle-style"
                value={subtitleStyle}
                onChange={(e) => onSubtitleStyleChange(e.target.value)}
                className={styles.styleSelect}
              >
                {subtitleStyles.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label[lang]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!canChooseSubtitleStyle && subtitlesEnabled && (
            <p className={styles.styleNote}>
              {isSpanish
                ? 'Tu plan actual aplica subtítulos base estándar.'
                : 'Your current plan applies clean standard subtitles.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export { WizardStep4 };
export default WizardStep4;
