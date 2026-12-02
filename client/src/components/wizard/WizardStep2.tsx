//WizardStep2
import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslations';
import { type VisualFormatItem } from './StudioLiteWorkspaceWizard';
import {
  getOptionAccessState,
  getPlanWizardPolicy,
  type PlanTier,
  type PresetVariantDefinition,
} from './wizardPlanConfig';
import styles from './WizardStep2.module.css';

export interface CatalogVariantItem extends PresetVariantDefinition {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface CatalogFormatItem extends VisualFormatItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep2Props {
  categoryId: string;
  selectedVariantId: string;
  selectedFormatId: string;
  planTier: PlanTier;
  variants: CatalogVariantItem[];
  formats: CatalogFormatItem[];
  onSelectVariant: (variantId: string) => void;
  onSelectFormat: (formatId: string) => void;
}

function Step2CardImage({
  folder,
  id,
  label,
}: {
  folder: 'variants' | 'formats';
  id: string;
  label: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/wizard/${folder}/${id}.png`}
      alt={label}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.cardImage}
    />
  );
}

function WizardStep2({
  categoryId,
  selectedVariantId,
  selectedFormatId,
  planTier,
  variants,
  formats,
  onSelectVariant,
  onSelectFormat,
}: WizardStep2Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const lang = isSpanish ? 'es' : 'en';
  const policy = getPlanWizardPolicy(planTier);

  const categoryVariants = variants.filter((v) => v.categoryId === categoryId);

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? '2. Variante de Preset y Formato Visual'
            : '2. Preset Variant & Visual Format'}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Elige visualmente la variante de tu categoría y el estilo del video.'
            : 'Visually choose the variant for your category and select the visual format.'}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Variante del preset' : 'Preset variant'}
        </h3>

        <div className={styles.cardsGrid}>
          {categoryVariants.map((variant) => {
            const policyAccess = getOptionAccessState(
              policy.variants,
              variant.id,
              variant.isPaidOnly
            );
            const catalogAvailable =
              typeof variant.availableForPlan === 'boolean'
                ? variant.availableForPlan
                : true;
            const access = {
              enabled: policyAccess.enabled && catalogAvailable,
              locked: policyAccess.locked || !catalogAvailable,
            };
            const isSelected = selectedVariantId === variant.id;
            const catalogTag = variant.trending
              ? isSpanish
                ? 'Tendencia'
                : 'Trending'
              : variant.isNew
              ? isSpanish
                ? 'Nuevo'
                : 'New'
              : null;

            return (
              <button
                key={variant.id}
                type="button"
                disabled={!access.enabled}
                onClick={() => onSelectVariant(variant.id)}
                className={`${styles.optionCard} ${
                  isSelected ? styles.optionCardSelected : ''
                } ${access.locked ? styles.optionCardLocked : ''}`}
              >
                <Step2CardImage
                  folder="variants"
                  id={variant.id}
                  label={variant.label[lang]}
                />
                <div className={styles.cardTopRow}>
                  <span className={styles.cardTitle}>
                    {access.locked ? '🔒 ' : ''}
                    {variant.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || variant.badge[lang]}
                  </span>
                </div>
                <p className={styles.cardDesc}>{variant.description[lang]}</p>
                <span className={styles.cardMetaTag}>
                  {isSpanish ? 'Estilo:' : 'Style:'}{' '}
                  {variant.suggestedVisualStyle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Formato visual' : 'Visual format'}
        </h3>

        <div className={styles.cardsGrid}>
          {formats.map((fmt) => {
            const policyAccess = getOptionAccessState(
              policy.styleFormats,
              fmt.id,
              fmt.isPaidOnly
            );
            const catalogAvailable =
              typeof fmt.availableForPlan === 'boolean'
                ? fmt.availableForPlan
                : true;
            const access = {
              enabled: policyAccess.enabled && catalogAvailable,
              locked: policyAccess.locked || !catalogAvailable,
            };
            const isSelected = selectedFormatId === fmt.id;
            const catalogTag = fmt.trending
              ? isSpanish
                ? 'Tendencia'
                : 'Trending'
              : fmt.isNew
              ? isSpanish
                ? 'Nuevo'
                : 'New'
              : null;

            return (
              <button
                key={fmt.id}
                type="button"
                disabled={!access.enabled}
                onClick={() => onSelectFormat(fmt.id)}
                className={`${styles.optionCard} ${
                  isSelected ? styles.optionCardSelected : ''
                } ${access.locked ? styles.optionCardLocked : ''}`}
              >
                <Step2CardImage
                  folder="formats"
                  id={fmt.id}
                  label={fmt.label[lang]}
                />
                <div className={styles.cardTopRow}>
                  <span className={styles.cardTitle}>
                    {access.locked ? '🔒 ' : ''}
                    {fmt.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || fmt.badge[lang]}
                  </span>
                </div>
                <p className={styles.cardDesc}>{fmt.description[lang]}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { WizardStep2 };
export default WizardStep2;
