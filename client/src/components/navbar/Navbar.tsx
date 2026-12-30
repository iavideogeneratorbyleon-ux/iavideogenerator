import { nextPublicInterfaceLocale } from "../../i18n/locales";
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from '../../hooks/useTranslations';
import { CempaiSurfaceAtmosphere } from '../ui/CempaiAtmosphere/CempaiAtmosphere';
import styles from './Navbar.module.css';

export type ProductGroup = 'main' | 'extra';

export interface ProductMenuItem {
  id: string;
  group: ProductGroup;
  name: { en: string; es: string };
  summary: { en: string; es: string };
  highlights: { en: string[]; es: string[] };
}

export interface WorkspaceHamburgerMenuConfig {
  activeSection: 'studio-lite' | 'dashboard' | 'text-to-speech';
  videosCount: number;
  planLabel: string;
  userSummary: string;
  onSelectSection: (
    section: 'studio-lite' | 'dashboard' | 'text-to-speech'
  ) => void;
  onOpenUpgrade: () => void;
  onBackToLanding?: () => void;
  onSignOut: () => void;
}

export const MAIN_STUDIO_PRODUCTS: ProductMenuItem[] = [
  {
    id: 'studio-lite',
    group: 'main',
    name: { en: 'Studio Lite', es: 'Studio Lite' },
    summary: {
      en: 'Guided 5-step creation flow to turn ideas or scripts into videos quickly.',
      es: 'Flujo guiado en 5 pasos para convertir ideas o guiones en video rápido.',
    },
    highlights: {
      en: [
        'Presets, visual formats, aspect ratio, voice, and duration in one flow',
        'Automatic plan policy and credit validation',
        'Direct handoff into your workspace projects',
      ],
      es: [
        'Presets, formatos visuales, encuadre, voz y duración en un flujo',
        'Validación automática de políticas de plan y créditos',
        'Guardado directo en los proyectos de tu espacio de trabajo',
      ],
    },
  },
  {
    id: 'director-studio',
    group: 'main',
    name: { en: 'Director Studio', es: 'Director Studio' },
    summary: {
      en: 'Scene-by-scene creative direction with finer pacing and visual control.',
      es: 'Dirección creativa escena por escena con mayor control de ritmo y estilo.',
    },
    highlights: {
      en: [
        'Multi-scene structure and narrative pacing controls',
        'Consistent visual identity and voice direction',
        'Built for creators needing deeper editorial polish',
      ],
      es: [
        'Estructura multiescena y control narrativo del ritmo',
        'Identidad visual y dirección de voz consistentes',
        'Pensado para creadores que buscan mayor acabado editorial',
      ],
    },
  },
  {
    id: 'studio-blueprints',
    group: 'main',
    name: { en: 'Studio Blueprints', es: 'Studio Blueprints' },
    summary: {
      en: 'Reusable production frameworks and templates for repeatable formats.',
      es: 'Estructuras y plantillas reutilizables para formatos recurrentes.',
    },
    highlights: {
      en: [
        'Standardized structures for recurring series and campaigns',
        'Faster setup without rebuilding from scratch',
        'Aligned with team and multi-video workflows',
      ],
      es: [
        'Estructuras estandarizadas para series y campañas recurrentes',
        'Configuración ágil sin empezar desde cero cada vez',
        'Ideal para flujos constantes y escalables',
      ],
    },
  },
  {
    id: 'studio-memories',
    group: 'main',
    name: { en: 'Studio Memories', es: 'Studio Memories' },
    summary: {
      en: 'Persistent brand, style, and story memory across future productions.',
      es: 'Memoria persistente de estilo, marca y contexto entre producciones.',
    },
    highlights: {
      en: [
        'Retains preferred tones, formats, and recurring references',
        'Keeps continuity across episodes and updates',
        'Reduces repetitive prompt setup',
      ],
      es: [
        'Conserva tonos, formatos y referencias recurrentes',
        'Mantiene continuidad entre piezas y entregas',
        'Evita repetir configuraciones base en cada proyecto',
      ],
    },
  },
];

export const EXTRA_TOOL_PRODUCTS: ProductMenuItem[] = [
  {
    id: 'text-to-speech',
    group: 'extra',
    name: { en: 'Text to Speech', es: 'Text to Speech' },
    summary: {
      en: 'Convert written scripts into natural spoken narration tracks.',
      es: 'Convierte guiones escritos en locuciones naturales de voz.',
    },
    highlights: {
      en: [
        'Fast script-to-audio drafting',
        'Multiple voice tones and pacing options',
        'Ready to pair with video scenes',
      ],
      es: [
        'Paso rápido de texto a pista de audio',
        'Distintos tonos de voz y ritmos de lectura',
        'Listo para integrarse con tus escenas de video',
      ],
    },
  },
  {
    id: 'text-to-image',
    group: 'extra',
    name: { en: 'Text to Image', es: 'Text to Image' },
    summary: {
      en: 'Generate concept frames, thumbnails, and visual assets from prompts.',
      es: 'Genera cuadros conceptuales, portadas y recursos visuales desde texto.',
    },
    highlights: {
      en: [
        'Supports editorial, realistic, and stylized looks',
        'Useful for storyboarding and visual exploration',
        'Export-ready visual concepts',
      ],
      es: [
        'Soporta estilos editoriales, realistas y creativos',
        'Útil para previsualización y exploración visual',
        'Conceptos visuales listos para usar',
      ],
    },
  },
  {
    id: 'image-to-video',
    group: 'extra',
    name: { en: 'Image to Video', es: 'Image to Video' },
    summary: {
      en: 'Bring still images to life with subtle camera motion and depth.',
      es: 'Da movimiento de cámara y profundidad a imágenes fijas.',
    },
    highlights: {
      en: [
        'Turns static visuals into dynamic motion clips',
        'Controlled framing for social and editorial formats',
        'Smooth transition between still and motion',
      ],
      es: [
        'Convierte imágenes estáticas en clips con movimiento',
        'Encuadres adaptados a formatos verticales y horizontales',
        'Transición natural entre imagen fija y movimiento',
      ],
    },
  },
  {
    id: 'ai-voiceover',
    group: 'extra',
    name: { en: 'AI Voiceover', es: 'AI Voiceover' },
    summary: {
      en: 'Polished voice tracks tailored for explainers, promos, and shorts.',
      es: 'Locuciones cuidadas pensadas para explicativos, promos y shorts.',
    },
    highlights: {
      en: [
        'Clear vocal delivery for storytelling',
        'Consistent cadence across segments',
        'Quick iteration on script edits',
      ],
      es: [
        'Dicción clara para narrativa y explicación',
        'Cadencia uniforme a lo largo del guion',
        'Ajustes rápidos ante cambios de texto',
      ],
    },
  },
  {
    id: 'background-music',
    group: 'extra',
    name: { en: 'Background Music', es: 'Background Music' },
    summary: {
      en: 'Mood-matched ambient and rhythmic beds to support your video.',
      es: 'Bases musicales y ambientales acordes al tono de cada video.',
    },
    highlights: {
      en: [
        'Matches calm, energetic, or dramatic moods',
        'Balances underneath voice narration',
        'Enhances retention across short and long cuts',
      ],
      es: [
        'Se adapta a tonos calmados, dinámicos o dramáticos',
        'Acompaña sin opacar la voz principal',
        'Aporta cohesión sonora a tus piezas',
      ],
    },
  },
];

export interface NavbarProps {
  activeView: 'landing' | 'workspace';
  credits: number;
  onSelectBrand: () => void;
  onToggleView: () => void;
  onNavigateSection: (section: 'products' | 'plans' | 'pricing') => void;
  onSelectProduct: (product: ProductMenuItem) => void;
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onOpenPlansModal: () => void;
  onSignOut: () => void;
  onGoToDashboard?: () => void;
  workspaceMenu?: WorkspaceHamburgerMenuConfig;
}

const NAVBAR_COPY = {
  en: {
    products: 'Products',
    mainGroup: 'Main Studio',
    extraGroup: 'Extra Tools',
    plans: 'Plans',
    dashboard: 'Dashboard',
    light: 'Light',
    dark: 'Dark',
    themeLabel: 'Theme',
    languageLabel: 'Language',
    login: 'Log in',
    signup: 'Sign up',
    signOut: 'Sign out',
    credits: 'credits',
    balance: 'Balance',
    upgrade: 'Upgrade',
    menuLabel: 'Toggle navigation menu',
  },
  es: {
    products: 'Productos',
    mainGroup: 'Estudio Principal',
    extraGroup: 'Herramientas Extra',
    plans: 'Planes',
    dashboard: 'Dashboard',
    light: 'Claro',
    dark: 'Oscuro',
    themeLabel: 'Tema',
    languageLabel: 'Idioma',
    login: 'Iniciar sesión',
    signup: 'Registrarse',
    signOut: 'Cerrar sesión',
    credits: 'créditos',
    balance: 'Balance',
    upgrade: 'Upgrade',
    menuLabel: 'Abrir o cerrar menú de navegación',
  },
} as const;

export default function Navbar({
  activeView,
  credits,
  onSelectBrand,
  onToggleView,
  onNavigateSection,
  onSelectProduct,
  onOpenLogin,
  onOpenSignup,
  onOpenPlansModal,
  onSignOut,
  onGoToDashboard,
  workspaceMenu,
}: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage } = useTranslation();
  const { user, isAuthenticated } = useAuth();

  const [isProductsOpen, setIsProductsOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isMobileProductsExpanded, setIsMobileProductsExpanded] =
    useState<boolean>(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileWrapperRef = useRef<HTMLDivElement>(null);
  const productsToggleRef = useRef<HTMLButtonElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const productsId = useId();
  const mobileMenuId = useId();
  const mobileProductsId = useId();

  const lang = language;
  const nextLanguageLabel = nextPublicInterfaceLocale(language).toUpperCase();
  const copy = NAVBAR_COPY[lang];

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsProductsOpen(false);
      }
      if (
        mobileWrapperRef.current &&
        !mobileWrapperRef.current.contains(target)
      ) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;

      const focused = document.activeElement;
      if (isProductsOpen && dropdownRef.current?.contains(focused)) {
        productsToggleRef.current?.focus();
      }
      if (isMobileMenuOpen && mobileWrapperRef.current?.contains(focused)) {
        mobileToggleRef.current?.focus();
      }
      setIsProductsOpen(false);
      setIsMobileMenuOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isProductsOpen, isMobileMenuOpen]);

  const userWithAvatar = user as
    | { name?: string; email?: string; avatarUrl?: string; picture?: string }
    | null;
  const avatarSrc = userWithAvatar?.avatarUrl || userWithAvatar?.picture || '';
  const displayName = userWithAvatar?.name?.trim() || '';
  const displayEmail = userWithAvatar?.email?.trim() || '';
  const displayInitial = (displayName || displayEmail || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleProductClick = (product: ProductMenuItem, launcher: HTMLButtonElement | null) => {
    // The selected menu item unmounts. Keep its menu toggle as the dialog's focus return target.
    launcher?.focus({ preventScroll: true });
    setIsProductsOpen(false);
    setIsMobileMenuOpen(false);
    setIsMobileProductsExpanded(false);
    onSelectProduct(product);
  };

  const handlePlansClick = () => {
    setIsProductsOpen(false);
    setIsMobileMenuOpen(false);
    onOpenPlansModal();
  };

  const handleDashboardClick = () => {
    setIsProductsOpen(false);
    setIsMobileMenuOpen(false);
    if (onGoToDashboard) {
      onGoToDashboard();
      return;
    }
    if (workspaceMenu) {
      workspaceMenu.onSelectSection('dashboard');
      return;
    }
    if (activeView !== 'workspace') {
      onToggleView();
    }
  };

  const isDark = theme === 'dark';

  return (
    <header className={styles.navbar}>
      <CempaiSurfaceAtmosphere variant="accent" />
      <button
        type="button"
        onClick={() => {
          setIsProductsOpen(false);
          setIsMobileMenuOpen(false);
          onSelectBrand();
        }}
        className={styles.brandBtn}
      >
        Cempai.ai
      </button>

      <nav
        className={styles.desktopCenterNav}
        aria-label={lang === 'es' ? 'Navegación principal' : 'Main navigation'}
      >
        <div
          ref={dropdownRef}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
              setIsProductsOpen(false);
            }
          }}
        >
          <button
            type="button"
            ref={productsToggleRef}
            aria-expanded={isProductsOpen}
            aria-controls={isProductsOpen ? productsId : undefined}
            onClick={() => setIsProductsOpen((prev) => !prev)}
            className={`${styles.centerLink} ${
              isProductsOpen ? styles.centerLinkActive : ''
            }`}
          >
            <span>{copy.products}</span>
            <span
              aria-hidden="true"
              className={`${styles.chevron} ${
                isProductsOpen ? styles.chevronOpen : ''
              }`}
            >
              ▾
            </span>
          </button>

          {isProductsOpen && (
            <div className={styles.dropdownMenu} id={productsId}>
              <CempaiSurfaceAtmosphere />
              <div className={styles.dropdownColumn}>
                <span className={styles.dropdownHeading}>{copy.mainGroup}</span>
                {MAIN_STUDIO_PRODUCTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleProductClick(item, productsToggleRef.current)}
                    className={styles.dropdownItem}
                  >
                    <span className={styles.dropdownItemTitle}>
                      {item.name[lang]}
                    </span>
                    <span className={styles.dropdownItemDesc}>
                      {item.summary[lang]}
                    </span>
                  </button>
                ))}
              </div>

              <div className={styles.dropdownColumn}>
                <span className={styles.dropdownHeading}>{copy.extraGroup}</span>
                {EXTRA_TOOL_PRODUCTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleProductClick(item, productsToggleRef.current)}
                    className={styles.dropdownItem}
                  >
                    <span className={styles.dropdownItemTitle}>
                      {item.name[lang]}
                    </span>
                    <span className={styles.dropdownItemDesc}>
                      {item.summary[lang]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handlePlansClick}
          className={styles.centerLink}
        >
          {copy.plans}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsProductsOpen(false);
            onNavigateSection('products');
          }}
          className={styles.centerLink}
        >
          {lang === 'es' ? 'Explorar' : 'Overview'}
        </button>
      </nav>

      <div className={styles.desktopRightControls}>
        {isAuthenticated && (
          <button
            type="button"
            onClick={handleDashboardClick}
            className={styles.utilityBtn}
          >
            {copy.dashboard}
          </button>
        )}

        {isAuthenticated ? (
          <>
            <button
              type="button"
              onClick={onOpenPlansModal}
              className={styles.creditsPill}
              title={
                lang === 'es'
                  ? 'Ver planes y créditos'
                  : 'View plans and credits'
              }
            >
              <span>⚡ {credits}</span>
              <span>{copy.credits}</span>
            </button>

            <span
              className={styles.avatarBadge}
              title={displayName || displayEmail || 'User'}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName || 'Avatar'}
                  className={styles.avatarImg}
                />
              ) : (
                displayInitial
              )}
            </span>

            <button
              type="button"
              onClick={onSignOut}
              className={styles.signOutBtn}
            >
              {copy.signOut}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenLogin}
              className={styles.loginBtn}
            >
              {copy.login}
            </button>

            <button
              type="button"
              onClick={onOpenSignup}
              className={styles.signupBtn}
            >
              {copy.signup}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          title={copy.themeLabel}
          className={styles.utilityBtn}
        >
          {isDark ? `☀️ ${copy.light}` : `🌙 ${copy.dark}`}
        </button>

        <button
          type="button"
          onClick={toggleLanguage}
          aria-label={`${copy.languageLabel}: ${nextLanguageLabel}`}
          className={styles.langToggleBtn}
        >
          {nextLanguageLabel}
        </button>
      </div>

      <div
        ref={mobileWrapperRef}
        className={styles.mobileRightBar}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
            setIsMobileMenuOpen(false);
          }
        }}
      >
        {isAuthenticated && (
          <button
            type="button"
            onClick={onOpenPlansModal}
            className={styles.creditsPill}
            aria-label={`${copy.balance}: ${credits} ${copy.credits}`}
          >
            <span>⚡ {credits}</span>
          </button>
        )}

        <button
          type="button"
          ref={mobileToggleRef}
          aria-expanded={isMobileMenuOpen}
          aria-controls={isMobileMenuOpen ? mobileMenuId : undefined}
          aria-label={copy.menuLabel}
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          className={`${styles.hamburgerBtn} ${
            isMobileMenuOpen ? styles.hamburgerBtnActive : ''
          }`}
        >
          <span aria-hidden="true">{isMobileMenuOpen ? '✕' : '☰'}</span>
        </button>

        {isMobileMenuOpen && (
          <nav
            className={styles.mobileSheetMenu}
            id={mobileMenuId}
            aria-label={lang === 'es' ? 'Navegación principal' : 'Main navigation'}
          >
            <CempaiSurfaceAtmosphere />
            {isAuthenticated && (
              <div className={styles.mobileProfileHeader}>
                <span className={styles.avatarBadge}>
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={displayName || 'Avatar'}
                      className={styles.avatarImg}
                    />
                  ) : (
                    displayInitial
                  )}
                </span>
                <div className={styles.mobileProfileMeta}>
                  <span className={styles.mobileProfileName}>
                    {displayName || (lang === 'es' ? 'Usuario' : 'User')}
                  </span>
                  {displayEmail && (
                    <span className={styles.mobileProfileEmail}>
                      {displayEmail}
                    </span>
                  )}
                </div>
              </div>
            )}

            {isAuthenticated && (
              <button
                type="button"
                onClick={handleDashboardClick}
                aria-current={workspaceMenu?.activeSection === 'dashboard' ? 'page' : undefined}
                className={styles.mobilePrimaryItem}
              >
                {copy.dashboard}
              </button>
            )}

            <div className={styles.mobileBalanceBox}>
              <div className={styles.mobileBalanceTop}>
                <span className={styles.mobileBalanceTitle}>
                  ⚡ {copy.balance}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (workspaceMenu) {
                      workspaceMenu.onOpenUpgrade();
                    } else {
                      onOpenPlansModal();
                    }
                  }}
                  className={styles.mobileUpgradeBtn}
                >
                  {copy.upgrade}
                </button>
              </div>

              <div className={styles.mobileBalanceCredits}>
                <span>
                  {lang === 'es' ? 'Créditos disponibles' : 'Available credits'}
                </span>
                <strong>
                  {credits} {copy.credits}
                </strong>
              </div>
            </div>

            <div className={styles.mobileMenuGroup}>
              <button
                type="button"
                onClick={() => setIsMobileProductsExpanded((prev) => !prev)}
                aria-expanded={isMobileProductsExpanded}
                aria-controls={isMobileProductsExpanded ? mobileProductsId : undefined}
                className={styles.mobileListRow}
              >
                <span>{copy.products}</span>
                <span className={styles.mobileRowChevron} aria-hidden="true">
                  {isMobileProductsExpanded ? '▾' : '›'}
                </span>
              </button>

              {isMobileProductsExpanded && (
                <div className={styles.mobileNestedGroup} id={mobileProductsId}>
                  <span className={styles.mobileNestedHeading}>
                    {copy.mainGroup}
                  </span>
                  {MAIN_STUDIO_PRODUCTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleProductClick(item, mobileToggleRef.current)}
                      className={styles.mobileNestedRow}
                    >
                      {item.name[lang]}
                    </button>
                  ))}

                  <span className={styles.mobileNestedHeading}>
                    {copy.extraGroup}
                  </span>
                  {EXTRA_TOOL_PRODUCTS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleProductClick(item, mobileToggleRef.current)}
                      className={styles.mobileNestedRow}
                    >
                      {item.name[lang]}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handlePlansClick}
                className={styles.mobileListRow}
              >
                <span>{copy.plans}</span>
              </button>
            </div>

            <div className={styles.mobileMenuGroup}>
              <div className={styles.mobileControlRow}>
                <span className={styles.mobileControlLabel}>
                  {copy.themeLabel} ({isDark ? copy.dark : copy.light})
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  aria-label={copy.themeLabel}
                  onClick={toggleTheme}
                  className={`${styles.themeSwitch} ${
                    isDark ? styles.themeSwitchChecked : ''
                  }`}
                >
                  <span className={styles.themeSwitchThumb} />
                </button>
              </div>

              <div className={styles.mobileControlRow}>
                <span className={styles.mobileControlLabel}>
                  {copy.languageLabel}
                </span>
                <button
                  type="button"
                  onClick={toggleLanguage}
                  aria-label={`${copy.languageLabel}: ${nextLanguageLabel}`}
                  className={styles.langToggleBtn}
                >
                  {nextLanguageLabel}
                </button>
              </div>
            </div>

            <div className={styles.mobileMenuGroup}>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    if (workspaceMenu) {
                      workspaceMenu.onSignOut();
                    } else {
                      onSignOut();
                    }
                  }}
                  className={styles.mobileSignOutBtn}
                >
                  {copy.signOut}
                </button>
              ) : (
                <div className={styles.mobileAuthStack}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenLogin();
                    }}
                    className={styles.loginBtn}
                  >
                    {copy.login}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      onOpenSignup();
                    }}
                    className={styles.signupBtn}
                  >
                    {copy.signup}
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
