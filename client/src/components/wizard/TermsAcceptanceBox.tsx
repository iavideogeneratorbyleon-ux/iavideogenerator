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
  const { language } = useTranslation();
  const isSpanish = language === 'es';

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
          {isSpanish ? 'Acepto los ' : 'I accept the '}
          <button
            type="button"
            onClick={() => onOpenLegalDoc('terms')}
            className={styles.linkBtn}
          >
            {isSpanish ? 'Términos de Servicio' : 'Terms of Service'}
          </button>
          {isSpanish ? ' y la ' : ' and the '}
          <button
            type="button"
            onClick={() => onOpenLegalDoc('ai_policy')}
            className={styles.linkBtn}
          >
            {isSpanish
              ? 'Política de Generación de Contenido con IA'
              : 'AI Content Generation Policy'}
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
          {isSpanish
            ? 'Entiendo que el contenido generado por IA puede presentar ligeras variaciones visuales, de ritmo o de duración respecto a la estimación.'
            : 'I understand that AI-generated media may vary slightly in visuals, pacing, or duration compared to estimates.'}
        </span>
      </label>
    </div>
  );
}

export { TermsAcceptanceBox };
export default TermsAcceptanceBox;
