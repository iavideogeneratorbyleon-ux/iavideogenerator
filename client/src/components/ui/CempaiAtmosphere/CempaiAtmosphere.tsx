import styles from './CempaiAtmosphere.module.css';

interface AtmosphereProps {
  intensity?: 'low' | 'medium' | 'high';
}

export function CempaiFlow({ intensity = 'medium' }: AtmosphereProps) {
  return (
    <div className={styles.flow} aria-hidden="true" data-intensity={intensity}>
      <span className={styles.ribbon} />
      <span className={styles.ribbon} />
      <span className={styles.ribbon} />
    </div>
  );
}

export function CempaiGlow({ intensity = 'medium' }: AtmosphereProps) {
  return <div className={styles.glow} aria-hidden="true" data-intensity={intensity} />;
}

/** Decorative Flow and Glow for an isolated surface behind its controls. */
export function CempaiSurfaceAtmosphere() {
  return (
    <div className={styles.surface} aria-hidden="true">
      <CempaiGlow intensity="low" />
      <CempaiFlow intensity="low" />
    </div>
  );
}
