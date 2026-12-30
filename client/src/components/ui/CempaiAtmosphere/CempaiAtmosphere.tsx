import styles from './CempaiAtmosphere.module.css';

interface AtmosphereProps {
  intensity?: 'low' | 'medium' | 'high';
}

type FlowVariant = 'hero' | 'workspace' | 'surface' | 'accent';

const defaultVariant = {
  low: 'surface',
  medium: 'workspace',
  high: 'hero',
} as const;

interface FlowProps extends AtmosphereProps {
  variant?: FlowVariant;
}

export function CempaiFlow({ intensity = 'medium', variant = defaultVariant[intensity] }: FlowProps) {
  return (
    <div
      className={`${styles.flow} ${styles[variant]}`}
      aria-hidden="true"
      data-intensity={intensity}
      data-variant={variant}
    />
  );
}

export function CempaiGlow({ intensity = 'medium' }: AtmosphereProps) {
  return <div className={styles.glow} aria-hidden="true" data-intensity={intensity} />;
}

/** Positions the approved artwork behind an isolated surface's controls. */
export function CempaiSurfaceAtmosphere({ variant = 'surface' }: Pick<FlowProps, 'variant'>) {
  return (
    <div className={styles.surfaceLayer} aria-hidden="true">
      <CempaiFlow intensity="low" variant={variant} />
    </div>
  );
}
