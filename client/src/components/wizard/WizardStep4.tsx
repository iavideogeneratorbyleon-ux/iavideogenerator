//WizardStep4
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { type VoiceOptionItem } from "./StudioLiteWorkspaceWizard";
import {
  getPlanWizardPolicy,
  type PlanTier,
  type WizardNarrationMode,
} from "./wizardPlanConfig";
import step3Styles from "./WizardStep3.module.css";
import styles from "./WizardStep4.module.css";

export interface CatalogVoiceOption extends VoiceOptionItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep4Props {
  voice: string;
  narrationMode: WizardNarrationMode;
  customNarrationHook: string;
  customOutroCta: string;
  presetId: string;
  selectedMusicKey?: string;
  planTier: PlanTier;
  promptText: string;
  voices: CatalogVoiceOption[];
  onVoiceChange: (voiceId: string) => void;
  onNarrationModeChange: (mode: WizardNarrationMode) => void;
  onCustomNarrationHookChange: (hook: string) => void;
  onCustomOutroCtaChange: (cta: string) => void;
  onMusicChange?: (musicKey: string) => void;
}

const API_BASE_URL = import.meta.env?.VITE_API_URL || "http://localhost:3030";
const VOICE_PREVIEW_ENDPOINT =
  import.meta.env?.VITE_VOICE_PREVIEW_ENDPOINT || "/api/voice/preview";

const SAMPLE_VOICE_TEXT: Record<"es" | "en", string> = {
  es: "Hola, esta es una muestra rápida de cómo suena esta voz para tu video en Studio Lite.",
  en: "Hello, this is a quick sample of how this voice sounds for your Studio Lite video.",
};

const NARRATION_OPTIONS: Array<{
  id: WizardNarrationMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
}> = [
  {
    id: "hook_and_cta",
    badge: { en: "Standard", es: "Estándar" },
    label: { en: "Intro Hook & Outro CTA", es: "Intro Hook y Outro CTA" },
    description: {
      en: "Opens with an attention hook, delivers the core narrative, and closes with a call to action.",
      es: "Abre con un gancho inicial, desarrolla el tema y cierra con un llamado a la acción.",
    },
  },
  {
    id: "continuous",
    badge: { en: "Flow", es: "Continuo" },
    label: {
      en: "Continuous (No Hook / CTA)",
      es: "Narración Continua (sin Hook/CTA)",
    },
    description: {
      en: "Unbroken narrative flow without intro hook or closing call to action.",
      es: "Flujo narrativo corrido sin gancho de apertura ni cierre promocional.",
    },
  },
  {
    id: "custom",
    badge: { en: "Plan+", es: "Plan+" },
    label: { en: "Custom Hook / Outro CTA", es: "Gancho / Outro CTA Custom" },
    description: {
      en: "Specify your own opening hook and closing call to action within your plan character limit.",
      es: "Define tu propia apertura y llamado a la acción final según el límite de tu plan.",
    },
  },
];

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
  narrationMode,
  customNarrationHook,
  customOutroCta,
  presetId,
  selectedMusicKey = "auto_preset",
  planTier,
  promptText,
  voices,
  onVoiceChange,
  onNarrationModeChange,
  onCustomNarrationHookChange,
  onCustomOutroCtaChange,
  onMusicChange,
}: WizardStep4Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang: "es" | "en" = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(
    null
  );
  const [previewError, setPreviewError] = useState<string>("");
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

  const canUseCustom =
    policy.allowedNarrationModes.includes("custom") &&
    policy.allowCustomNarrationHooks;

  const handlePlayVoicePreview = async (voiceItem: CatalogVoiceOption) => {
    setPreviewError("");

    if (previewingVoiceId === voiceItem.id) {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      return;
    }

    stopCurrentAudio();
    setPreviewingVoiceId(voiceItem.id);

    try {
      const token = localStorage.getItem("cempa_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const customSnippet = promptText.trim().slice(0, 140);
      const sampleText =
        customSnippet.length >= 12 ? customSnippet : SAMPLE_VOICE_TEXT[lang];

      const response = await fetch(`${API_BASE_URL}${VOICE_PREVIEW_ENDPOINT}`, {
        method: "POST",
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

      const contentType = response.headers.get("content-type") || "";
      let audioSrc = "";

      if (contentType.includes("application/json")) {
        const data = await response.json();
        audioSrc =
          data?.audioUrl ||
          data?.url ||
          (data?.audioBase64
            ? `data:audio/mpeg;base64,${data.audioBase64}`
            : "");
      } else {
        const blob = await response.blob();
        objectUrlRef.current = URL.createObjectURL(blob);
        audioSrc = objectUrlRef.current;
      }

      if (!audioSrc) {
        throw new Error("Empty audio preview");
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
            ? "No se pudo reproducir la muestra de audio."
            : "Could not play the audio preview."
        );
      };

      await audio.play();
    } catch {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      setPreviewError(
        isSpanish
          ? "Vista previa de voz no disponible en este momento."
          : "Voice preview is unavailable right now."
      );
    }
  };

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? "4. Voz, Estructura de Narración y Música"
            : "4. Narration Voice, Structure & Music"}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? "Configura la voz, la estructura narrativa y la música de fondo vinculada a tu preset."
            : "Configure narration voice, narrative structure, and background music tied to your preset."}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? "Voz de narración" : "Narration voice"}
        </h3>

        <div className={styles.voiceGrid}>
          {orderedVoices.map((item) => {
            const planAllowsVoice =
              item.tier === "free" || policy.allowProVoices;
            const catalogAvailable =
              typeof item.availableForPlan === "boolean"
                ? item.availableForPlan
                : true;
            const isAllowed = planAllowsVoice && catalogAvailable;
            const isSelected = voice === item.id;
            const isPlaying = previewingVoiceId === item.id;
            const catalogTag = item.trending
              ? isSpanish
                ? "Tendencia"
                : "Trending"
              : item.isNew
              ? isSpanish
                ? "Nuevo"
                : "New"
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
                  isSelected ? styles.voiceCardSelected : ""
                } ${!isAllowed ? styles.voiceCardLocked : ""}`}
              >
                <div className={styles.voiceTopRow}>
                  <VoiceAvatarImage voiceId={item.id} alt={item.voiceName} />
                  <span className={styles.voiceName}>
                    {!isAllowed ? "🔒 " : ""}
                    {item.voiceName}
                  </span>
                  <span className={styles.tierBadge}>
                    {catalogTag ||
                      `${item.language.toUpperCase()} · ${
                        item.tier === "pro"
                          ? isSpanish
                            ? "Plan+"
                            : "Plan+"
                          : isSpanish
                          ? "Gratis"
                          : "Free"
                      }`}
                  </span>
                </div>
                <span className={styles.voiceProfile}>
                  {item.id} · {item.profile}
                  {isPlaying
                    ? isSpanish
                      ? " · Reproduciendo..."
                      : " · Playing..."
                    : ""}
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

      <div className={step3Styles.sectionBlock}>
        <h3 className={step3Styles.sectionHeading}>
          {isSpanish ? "Estructura de narración" : "Narration structure"}
        </h3>

        <div className={step3Styles.narrationGrid}>
          {NARRATION_OPTIONS.map((item) => {
            const isCustomItem = item.id === "custom";
            const isAllowed =
              policy.allowedNarrationModes.includes(item.id) &&
              (!isCustomItem || policy.allowCustomNarrationHooks);
            const isSelected = narrationMode === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!isAllowed}
                onClick={() => onNarrationModeChange(item.id)}
                className={`${step3Styles.optionCard} ${
                  isSelected ? step3Styles.optionCardSelected : ""
                } ${!isAllowed ? step3Styles.optionCardLocked : ""}`}
              >
                <div className={step3Styles.cardTitleRow}>
                  <span className={step3Styles.cardTitle}>
                    {!isAllowed ? "🔒 " : ""}
                    {item.label[lang]}
                  </span>
                  <span className={step3Styles.cardBadge}>
                    {item.badge[lang]}
                  </span>
                </div>
                <p className={step3Styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>

        {narrationMode === "custom" && canUseCustom && (
          <div className={step3Styles.customHookBox}>
            <div className={step3Styles.customHookMeta}>
              <span>
                {isSpanish
                  ? "Apertura o instrucción personalizada (Intro Hook):"
                  : "Custom opening hook or note (Intro Hook):"}
              </span>
              <span className={step3Styles.hookCounter}>
                {customNarrationHook.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customNarrationHook}
              onChange={(e) => onCustomNarrationHookChange(e.target.value)}
              placeholder={
                isSpanish
                  ? "Ej. Empieza con una pregunta intrigante sobre el espacio..."
                  : "E.g. Start with an intriguing question about space..."
              }
              className={step3Styles.customHookInput}
            />

            <div className={step3Styles.customHookMeta}>
              <span>
                {isSpanish
                  ? "Cierre o llamado a la acción personalizado (Outro CTA):"
                  : "Custom closing call to action (Outro CTA):"}
              </span>
              <span className={step3Styles.hookCounter}>
                {customOutroCta.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customOutroCta}
              onChange={(e) => onCustomOutroCtaChange(e.target.value)}
              placeholder={
                isSpanish
                  ? "Ej. Guarda este video o visita nuestro enlace..."
                  : "E.g. Save this video or visit our link..."
              }
              className={step3Styles.customHookInput}
            />
          </div>
        )}
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish
            ? "Música de fondo (según preset)"
            : "Background music (by preset)"}
        </h3>

        <div className={styles.subtitlesCard}>
          <select
            value={selectedMusicKey}
            onChange={(e) => onMusicChange?.(e.target.value)}
            className={styles.styleSelect}
          >
            <option value="auto_preset">
              {isSpanish
                ? `Automática según preset (${presetId || "default"})`
                : `Automatic by preset (${presetId || "default"})`}
            </option>
            <option value="none">
              {isSpanish ? "Sin música de fondo" : "No background music"}
            </option>
          </select>

          <p className={styles.styleNote}>
            {isSpanish
              ? "Selector preparado para integrar las pistas musicales filtradas por el preset narrativo elegido."
              : "Selector ready to integrate preset-filtered music tracks in the next refinement."}
          </p>
        </div>
      </div>
    </div>
  );
}

export { WizardStep4 };
export default WizardStep4;
