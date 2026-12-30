import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { CempaiSurfaceAtmosphere } from '../CempaiAtmosphere/CempaiAtmosphere';
import styles from './ModalShell.module.css';

export type ModalShellAtmosphereVariant = 'surface' | 'workspace' | 'accent';

export interface ModalShellProps {
  children: ReactNode;
  onClose: () => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  className?: string;
  backdropClassName?: string;
  contentClassName?: string;
  atmosphereVariant?: ModalShellAtmosphereVariant;
  showAtmosphere?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
}

function getTabStops(dialog: HTMLElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]',
  )].filter(element => (
    element.tabIndex >= 0
    && !element.matches(':disabled')
    && element.getClientRects().length > 0
    && getComputedStyle(element).visibility === 'visible'
    && !element.closest('[inert]')
  ));
}

/**
 * Shared visual presentation shell for Cempai.ai dialogs.
 * Pins CempaiSurfaceAtmosphere behind scrollable dialog content while
 * preserving caller-owned content, accessibility labels, and close behavior.
 */
export function ModalShell({
  children,
  onClose,
  ariaLabelledBy,
  ariaLabel,
  className,
  backdropClassName,
  contentClassName,
  atmosphereVariant = 'surface',
  showAtmosphere = true,
  closeOnBackdropClick = true,
  closeOnEscape = true,
}: ModalShellProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const launcher = document.activeElement;
    const initialFocus = getTabStops(dialog)[0] ?? dialog;
    initialFocus.focus({ preventScroll: true });

    return () => {
      if (launcher instanceof HTMLElement && launcher.isConnected && launcher.getClientRects().length > 0) {
        launcher.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && closeOnEscape) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const tabStops = getTabStops(dialog);
      const focused = document.activeElement;
      const first = tabStops[0];
      const last = tabStops[tabStops.length - 1];
      const boundary = event.shiftKey ? first : last;

      if (focused === boundary || !tabStops.some(element => element === focused)) {
        event.preventDefault();
        const next = event.shiftKey ? last : first;
        (next ?? dialog).focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closeOnEscape, onClose]);

  const backdropClasses = backdropClassName
    ? `${styles.backdrop} ${backdropClassName}`
    : styles.backdrop;
  const panelClasses = className ? `${styles.panel} ${className}` : styles.panel;
  const contentClasses = contentClassName
    ? `${styles.content} ${contentClassName}`
    : styles.content;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className={backdropClasses}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (closeOnBackdropClick && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={panelClasses}>
        {showAtmosphere && <CempaiSurfaceAtmosphere variant={atmosphereVariant} />}
        <div className={contentClasses}>{children}</div>
      </div>
    </div>
  );
}

export default ModalShell;
