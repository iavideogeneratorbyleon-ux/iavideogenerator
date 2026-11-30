//WizardStep1
import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import {
  getOptionAccessState,
  getPlanWizardPolicy,
  type PlanTier,
  type PresetCategoryDefinition,
  type WizardInputMode,
} from './wizardPlanConfig';
import styles from './WizardStep1.module.css';

interface WizardStep1Props {
  mode: WizardInputMode;
  prompt: string;
  categoryId: string;
  categories: PresetCategoryDefinition[];
  planTier: PlanTier;
  onModeChange: (mode: WizardInputMode) => void;
  onPromptChange: (prompt: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onLockedScriptMode?: () => void;
}

const SAMPLE_IDEAS: Array<{
  en: string;
  es: string;
  promptEn: string;
  promptEs: string;
}> = [
  {
    en: 'Space & Black Holes',
    es: 'Espacio y Agujeros Negros',
    promptEn:
      'Explain how event horizons and gravity bend light around a black hole in clear, engaging steps.',
    promptEs:
      'Explica de forma clara cómo el horizonte de sucesos y la gravedad desvían la luz cerca de un agujero negro.',
  },
  {
    en: 'Smart Habits',
    es: 'Hábitos Inteligentes',
    promptEn:
      'Share three practical daily habits that improve focus and energy without burnout.',
    promptEs:
      'Comparte tres hábitos diarios prácticos para mejorar el enfoque y la energía sin agotarte.',
  },
  {
    en: 'History Snapshot',
    es: 'Crónica Histórica',
    promptEn:
      'Tell the story of an overlooked invention that quietly transformed everyday life.',
    promptEs:
      'Cuenta la historia de un invento poco conocido que transformó la vida cotidiana.',
  },
];

function CategoryCardImage({
  categoryId,
  label,
}: {
  categoryId: string;
  label: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/wizard/categories/${categoryId}.png`}
      alt={label}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.cardImage}
    />
  );
}

function WizardStep1({
  mode,
  prompt,
  categoryId,
  categories,
  planTier,
  onModeChange,
  onPromptChange,
  onSelectCategory,
  onLockedScriptMode,
}: WizardStep1Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const lang = isSpanish ? 'es' : 'en';
  const policy = getPlanWizardPolicy(planTier);

  const handleScriptClick = () => {
    if (!policy.allowCustomScript) {
      onLockedScriptMode?.();
      return;
    }
    onModeChange('custom_script');
  };

  return (
    <div className={styles.stepStack}>
      <div className={styles.headerRow}>
        <div>
          <h2 className={styles.stepTitle}>
            {isSpanish
              ? '1. Idea o Guion y Categoría Narrativa'
              : '1. Idea or Script & Narrative Category'}
          </h2>
          <p className={styles.stepSubtitle}>
            {isSpanish
              ? 'Escribe tu concepto o guion y elige visualmente la categoría.'
              : 'Write your concept or script and visually pick the category.'}
          </p>
        </div>

        <div
          className={styles.modeToggleGroup}
          role="group"
          aria-label={isSpanish ? 'Modo de entrada' : 'Input mode'}
        >
          <button
            type="button"
            onClick={() => onModeChange('idea')}
            className={`${styles.modeBtn} ${
              mode === 'idea' ? styles.modeBtnActive : ''
            }`}
          >
            {isSpanish ? 'Idea rápida' : 'Quick Idea'}
          </button>

          <button
            type="button"
            onClick={handleScriptClick}
            aria-disabled={!policy.allowCustomScript}
            className={`${styles.modeBtn} ${
              mode === 'custom_script' ? styles.modeBtnActive : ''
            } ${!policy.allowCustomScript ? styles.modeBtnLocked : ''}`}
          >
            {isSpanish ? 'Guion propio' : 'Custom Script'}{' '}
            {!policy.allowCustomScript ? '🔒' : ''}
          </button>
        </div>
      </div>

      <div className={styles.inputSection}>
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder={
            mode === 'custom_script'
              ? isSpanish
                ? 'Pega o escribe aquí tu guion listo para narrar...'
                : 'Paste or write your ready-to-narrate script here...'
              : isSpanish
              ? 'Ej. Explica cómo funcionan los agujeros negros en un tono claro y visual...'
              : 'E.g. Explain how black holes work in a clear, engaging tone...'
          }
          className={styles.promptTextarea}
        />

        <div className={styles.samplesRow}>
          <span className={styles.samplesLabel}>
            {isSpanish ? 'Ideas rápidas:' : 'Quick ideas:'}
          </span>
          {SAMPLE_IDEAS.map((sample) => (
            <button
              key={sample.en}
              type="button"
              onClick={() =>
                onPromptChange(isSpanish ? sample.promptEs : sample.promptEn)
              }
              className={styles.sampleChip}
            >
              {isSpanish ? sample.es : sample.en}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.categorySection}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Categoría de preset' : 'Preset category'}
        </h3>

        <div className={styles.categoryGrid}>
          {categories.map((cat) => {
            const access = getOptionAccessState(
              policy.categories,
              cat.id,
              cat.isPaidOnly
            );
            const isSelected = categoryId === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                disabled={!access.enabled}
                onClick={() => onSelectCategory(cat.id)}
                className={`${styles.categoryCard} ${
                  isSelected ? styles.categoryCardSelected : ''
                } ${access.locked ? styles.categoryCardLocked : ''}`}
              >
                <CategoryCardImage
                  categoryId={cat.id}
                  label={cat.label[lang]}
                />
                <div className={styles.cardTopRow}>
                  <span className={styles.cardTitle}>
                    {access.locked ? '🔒 ' : ''}
                    {cat.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>{cat.badge[lang]}</span>
                </div>
                <p className={styles.cardDesc}>{cat.description[lang]}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { WizardStep1 };
export default WizardStep1;
