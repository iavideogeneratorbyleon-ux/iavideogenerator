//WizardStep4
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import {
  type SubtitleStyleOptionItem,
  type VoiceOptionItem,
} from './StudioLiteWorkspaceWizard';
import { getPlanWizardPolicy, type PlanTier } from './wizardPlanConfig';
import styles from './WizardStep4.module.css';

export interface CatalogVoiceOption extends VoiceOptionItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface CatalogSubtitleStyleOption extends SubtitleStyleOptionItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep4Props {
  voice: string;
  planTier: PlanTier;
  promptText: string;
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  subtitleStyles: CatalogSubtitleStyleOption[];
  voices: CatalogVoiceOption[];
  onVoiceChange: (voiceId: string) => void;
  onSubtitlesEnabledChange: (enabled: boolean) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

const API_BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:3030';
const VOICE_PREVIEW_ENDPOINT =
  import.meta.env?.VITE_VOICE_PREVIEW_ENDPOINT || '/api/voice/preview';

const SAMPLE_VOICE_TEXT: Record<'es' | 'en', string> = {
  es: 'Hola, esta es una muestra rápida de cómo suena esta voz para tu video en Studio Lite.',
  en: 'Hello, this is a quick sample of how this voice sounds for your Studio Lite video.',
};

function VoiceAvatarImage({
  voiceId,
  alt,
}: {
  voiceId: string;
  alt: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/wizard/voices/${voiceId}.png`}
      alt={alt}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.voiceAvatar}
    />
  );
}

function WizardStep4({
  voice,
  planTier,
  promptText,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  subtitleStyles,
  voices,
  onVoiceChange,
  onSubtitlesEnabledChange,
  onSubtitleStyleChange,
}: WizardStep4Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const lang: 'es' | 'en' = isSpanish ? 'es' : 'en';
  const policy = getPlanWizardPolicy(planTier);

  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(
    null
  );
  const [previewError, setPreviewError] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const stopCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCurrentAudio();
    };
  }, []);

  const orderedVoices = useMemo(() => {
    const langVoices = voices.filter((v) => v.language === lang);
    const otherVoices = voices.filter((v) => v.language !== lang);
    return [...langVoices, ...otherVoices];
  }, [lang, voices]);

  const handlePlayVoicePreview = async (voiceItem: CatalogVoiceOption) => {
    setPreviewError('');

    if (previewingVoiceId === voiceItem.id) {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      return;
    }

    stopCurrentAudio();
    setPreviewingVoiceId(voiceItem.id);

    try {
      const token = localStorage.getItem('cempa_token');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const customSnippet = promptText.trim().slice(0, 140);
      const sampleText =
        customSnippet.length >= 12 ? customSnippet : SAMPLE_VOICE_TEXT[lang];

      const response = await fetch(`${API_BASE_URL}${VOICE_PREVIEW_ENDPOINT}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          voiceId: voiceItem.voiceId,
          voiceKey: voiceItem.id,
          voiceName: voiceItem.voiceName,
          language: voiceItem.language,
          text: sampleText,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      let audioSrc = '';

      if (contentType.includes('application/json')) {
        const data = await response.json();
        audioSrc =
          data?.audioUrl ||
          data?.url ||
          (data?.audioBase64
            ? `data:audio/mpeg;base64,${data.audioBase64}`
            : '');
      } else {
        const blob = await response.blob();
        objectUrlRef.current = URL.createObjectURL(blob);
        audioSrc = objectUrlRef.current;
      }

      if (!audioSrc) {
        throw new Error('Empty audio preview');
      }

      const audio = new Audio(audioSrc);
      audioRef.current = audio;
      audio.onended = () => {
        stopCurrentAudio();
        setPreviewingVoiceId(null);
      };
      audio.onerror = () => {
        stopCurrentAudio();
        setPreviewingVoiceId(null);
        setPreviewError(
          isSpanish
            ? 'No se pudo reproducir la muestra de audio.'
            : 'Could not play the audio preview.'
        );
      };

      await audio.play();
    } catch {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      setPreviewError(
        isSpanish
          ? 'Vista previa de voz no disponible en este momento.'
          : 'Voice preview is unavailable right now.'
      );
    }
  };

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? '4. Voz de Narración y Subtítulos'
            : '4. Narration Voice & Subtitles'}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Elige una voz y configura los subtítulos del video.'
            : 'Choose a voice and configure your video subtitles.'}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Voz de narración' : 'Narration voice'}
        </h3>

        <div className={styles.voiceGrid}>
          {orderedVoices.map((item) => {
            const planAllowsVoice =
              item.tier === 'free' || policy.allowProVoices;
            const catalogAvailable =
              typeof item.availableForPlan === 'boolean'
                ? item.availableForPlan
                : true;
            const isAllowed = planAllowsVoice && catalogAvailable;
            const isSelected = voice === item.id;
            const isPlaying = previewingVoiceId === item.id;
            const catalogTag = item.trending
              ? isSpanish
                ? 'Tendencia'
                : 'Trending'
              : item.isNew
              ? isSpanish
                ? 'Nuevo'
                : 'New'
              : null;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!isAllowed}
                onClick={() => {
                  onVoiceChange(item.id);
                  void handlePlayVoicePreview(item);
                }}
                className={`${styles.voiceCard} ${
                  isSelected ? styles.voiceCardSelected : ''
                } ${!isAllowed ? styles.voiceCardLocked : ''}`}
              >
                <div className={styles.voiceTopRow}>
                  <VoiceAvatarImage voiceId={item.id} alt={item.voiceName} />
                  <span className={styles.voiceName}>
                    {!isAllowed ? '🔒 ' : ''}
                    {item.voiceName}
                  </span>
                  <span className={styles.tierBadge}>
                    {catalogTag ||
                      `${item.language.toUpperCase()} · ${
                        item.tier === 'pro'
                          ? isSpanish
                            ? 'Plan+'
                            : 'Plan+'
                          : isSpanish
                          ? 'Gratis'
                          : 'Free'
                      }`}
                  </span>
                </div>
                <span className={styles.voiceProfile}>
                  {item.id} · {item.profile}
                  {isPlaying
                    ? isSpanish
                      ? ' · Reproduciendo...'
                      : ' · Playing...'
                    : ''}
                </span>
              </button>
            );
          })}
        </div>

        {previewError && (
          <p className={styles.styleNote} role="status">
            {previewError}
          </p>
        )}
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Subtítulos en video' : 'Video subtitles'}
        </h3>

        <div className={styles.subtitlesCard}>
          <label className={styles.toggleRow}>
            <div>
              <span className={styles.toggleTitle}>
                {isSpanish
                  ? 'Activar subtítulos generados'
                  : 'Enable generated subtitles'}
              </span>
              <p className={styles.toggleDesc}>
                {policy.allowSubtitles
                  ? isSpanish
                    ? 'Sincroniza subtítulos con la narración del video.'
                    : 'Sync subtitles with your video narration.'
                  : isSpanish
                  ? 'Tu plan actual no incluye subtítulos.'
                  : 'Your current plan does not include subtitles.'}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!policy.allowSubtitles}
              checked={policy.allowSubtitles && subtitlesEnabled}
              onChange={(e) => onSubtitlesEnabledChange(e.target.checked)}
              className={styles.toggleCheckbox}
            />
          </label>

          {policy.allowSubtitles && subtitlesEnabled && (
            <>
              <select
                value={subtitleStyle}
                disabled={!canChooseSubtitleStyle}
                onChange={(e) => onSubtitleStyleChange(e.target.value)}
                className={styles.styleSelect}
              >
                {subtitleStyles.map((styleItem) => {
                  const catalogAvailable =
                    typeof styleItem.availableForPlan === 'boolean'
                      ? styleItem.availableForPlan
                      : true;
                  const catalogTag = styleItem.trending
                    ? isSpanish
                      ? ' [Tendencia]'
                      : ' [Trending]'
                    : styleItem.isNew
                    ? isSpanish
                      ? ' [Nuevo]'
                      : ' [New]'
                    : '';

                  return (
                    <option
                      key={styleItem.id}
                      value={styleItem.id}
                      disabled={
                        !catalogAvailable ||
                        (!canChooseSubtitleStyle && styleItem.id !== 'auto')
                      }
                    >
                      {styleItem.label[lang]} ({styleItem.fontFamily}){catalogTag}
                    </option>
                  );
                })}
              </select>

              <p className={styles.styleNote}>
                {canChooseSubtitleStyle
                  ? isSpanish
                    ? 'Selecciona un estilo tipográfico o usa "Según Preset (Automático)".'
                    : 'Choose a subtitle typography style or use "Match Preset Style".'
                  : isSpanish
                  ? '🔒 La selección manual de estilo de subtítulos requiere un plan superior.'
                  : '🔒 Manual subtitle style selection requires a higher plan.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export { WizardStep4 };
export default WizardStep4;
