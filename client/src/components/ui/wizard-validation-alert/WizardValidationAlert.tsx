import { useEffect, useRef } from "react";
import { useTranslation } from "../../../hooks/useTranslations";
import styles from "./WizardValidationAlert.module.css";

interface WizardValidationAlertProps {
  message: string;
  alertKey: number;
  onDismiss: () => void;
}

function WizardValidationAlert({
  message,
  alertKey,
  onDismiss,
}: WizardValidationAlertProps) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const bannerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!message) return;
    bannerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [message, alertKey]);

  if (!message) return null;

  return (
    <div
      key={alertKey}
      ref={bannerRef}
      role="alert"
      aria-live="assertive"
      className={styles.alertBanner}
    >
      <div className={styles.alertContent}>
        <span className={styles.alertIcon} aria-hidden="true">
          ⚠️
        </span>
        <p className={styles.alertMessage}>{message}</p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        aria-label={isSpanish ? "Cerrar aviso" : "Dismiss alert"}
        className={styles.dismissBtn}
      >
        ×
      </button>
    </div>
  );
}

export { WizardValidationAlert };
export default WizardValidationAlert;