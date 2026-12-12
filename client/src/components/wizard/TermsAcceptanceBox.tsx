//TermsAccepanceBox
import { useTranslation } from '../../hooks/useTranslations';
import { type LegalDocType } from '../terms-modal/TermsModal';
import styles from './TermsAcceptanceBox.module.css';

export interface TermsAcceptanceBoxProps {
  acceptedTerms: boolean;
  acceptedAiDisclaimer: boolean;
  showTermsError?: boolean;
  showAiDisclaimerError?: boolean;
  onAcceptedTermsChange: (checked: boolean) => void;
  onAcceptedAiDisclaimerChange: (checked: boolean) => void;
  onOpenLegalDoc: (docType: LegalDocType) => void;
}

function TermsAcceptanceBox({
  acceptedTerms,
  acceptedAiDisclaimer,
  showTermsError = false,
  showAiDisclaimerError = false,
  onAcceptedTermsChange,
  onAcceptedAiDisclaimerChange,
  onOpenLegalDoc,
}: TermsAcceptanceBoxProps) {
  const { t } = useTranslation();

  return (
    <div className={styles.box}>
      <label
        className={`${styles.row} ${showTermsError ? styles.rowError : ''}`}
      >
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(e) => onAcceptedTermsChange(e.target.checked)}
          className={styles.checkbox}
        />
        <span>
          {t.uiText.termsAcceptanceBox.iAcceptThe}
          <button
            type="button"
            onClick={() => onOpenLegalDoc('terms')}
            className={styles.linkBtn}
          >
            {t.uiText.termsAcceptanceBox.termsOfService}
          </button>
          {t.uiText.termsAcceptanceBox.andThe}
          <button
            type="button"
            onClick={() => onOpenLegalDoc('ai_policy')}
            className={styles.linkBtn}
          >
            {t.uiText.termsAcceptanceBox.aiContentGenerationPolicy}
          </button>
          .
        </span>
      </label>

      <label
        className={`${styles.row} ${
          showAiDisclaimerError ? styles.rowError : ''
        }`}
      >
        <input
          type="checkbox"
          checked={acceptedAiDisclaimer}
          onChange={(e) => onAcceptedAiDisclaimerChange(e.target.checked)}
          className={styles.checkbox}
        />
        <span>
          {t.uiText.termsAcceptanceBox.iUnderstandThatAiGeneratedMediaMay}
        </span>
      </label>
    </div>
  );
}

export { TermsAcceptanceBox };
export default TermsAcceptanceBox;
