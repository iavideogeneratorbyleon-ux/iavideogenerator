import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import styles from "./InfoPopover.module.css";

interface InfoPopoverProps {
  title: string;
  text: string;
  ariaLabel?: string;
}

function InfoPopover({ title, text, ariaLabel }: InfoPopoverProps) {
  const [open, setOpen] = useState(false);
  const [mobileAnchorTop, setMobileAnchorTop] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverId = useId();

  const updateMobilePosition = useCallback(() => {
    if (typeof window === "undefined") return;
    if (window.innerWidth <= 640 && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;
      const clampedY = Math.max(72, Math.min(window.innerHeight - 96, centerY));
      setMobileAnchorTop(clampedY);
    } else {
      setMobileAnchorTop(null);
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMobilePosition();
    window.addEventListener("resize", updateMobilePosition);
    window.addEventListener("scroll", updateMobilePosition, true);
    return () => {
      window.removeEventListener("resize", updateMobilePosition);
      window.removeEventListener("scroll", updateMobilePosition, true);
    };
  }, [open, updateMobilePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const popoverStyle: CSSProperties | undefined =
    mobileAnchorTop !== null
      ? ({ "--popover-anchor-y": `${mobileAnchorTop}px` } as CSSProperties)
      : undefined;

  return (
    <span ref={containerRef} className={styles.wrapper}>
      <button
        ref={triggerRef}
        type="button"
        className={`${styles.trigger} ${open ? styles.triggerActive : ""}`}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel || title}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              updateMobilePosition();
            }
            return next;
          });
        }}
      >
        i
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={title}
          style={popoverStyle}
          className={styles.popover}
        >
          <p className={styles.title}>{title}</p>
          <p className={styles.text}>{text}</p>
        </div>
      )}
    </span>
  );
}

export { InfoPopover };
export default InfoPopover;