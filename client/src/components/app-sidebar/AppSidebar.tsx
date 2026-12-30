import { useAuth } from '../../context/AuthContext';
import { APP_ROUTES, type AppRouteId } from '../../navigation/appRoutes';
import { CempaiGlow, CempaiSurfaceAtmosphere } from '../ui/CempaiAtmosphere/CempaiAtmosphere';
import styles from './AppSidebar.module.css';

interface AppSidebarProps {
  currentRoute: AppRouteId;
  isEn: boolean;
  isAuthenticated: boolean;
  userEmail?: string | null;
  planLabel: string;
  credits: number;
  logoutLabel: string;
  onNavigate: (route: AppRouteId) => void;
  onOpenUpgrade: () => void;
  onBackToLanding: () => void;
  onLogout: () => void;
}

export default function AppSidebar({
  currentRoute,
  isEn,
  isAuthenticated,
  userEmail,
  planLabel,
  credits,
  logoutLabel,
  onNavigate,
  onOpenUpgrade,
  onBackToLanding,
  onLogout,
}: AppSidebarProps) {
  const { user } = useAuth();
  const userProfile = user as
    | { name?: string; email?: string; avatarUrl?: string; picture?: string }
    | null;

  const displayName =
    userProfile?.name?.trim() ||
    (isEn ? 'Creator Account' : 'Cuenta de Creador');
  const displayEmail = userEmail || userProfile?.email || '';
  const avatarSrc = userProfile?.avatarUrl || userProfile?.picture || '';
  const initial = (displayName || displayEmail || 'C')
    .trim()
    .charAt(0)
    .toUpperCase();

  const locale = isEn ? 'en' : 'es';
  const productGroups: Array<{ title: string; routes: AppRouteId[] }> = [
    {
      title: isEn ? 'Main Studio' : 'Estudio Principal',
      routes: ['studio-lite', 'products', 'features', 'plans'],
    },
    {
      title: isEn ? 'Extra Tools' : 'Herramientas Extra',
      routes: ['text-to-speech', 'extra-tools', 'pricing', 'testimonials'],
    },
  ];

  return (
    <aside
      className={styles.sidebar}
      aria-label={isEn ? 'Application navigation' : 'Navegación de la aplicación'}
    >
      <CempaiSurfaceAtmosphere variant="accent" />
      <div className={styles.accountSection}>
        <div className={styles.profileCard}>
          <CempaiGlow intensity="low" />
          <span className={styles.avatarBadge}>
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                className={styles.avatarImg}
              />
            ) : (
              initial
            )}
          </span>
          <div className={styles.profileMeta}>
            <span className={styles.badge}>CEMPA.AI</span>
            <p className={styles.userName} title={displayName}>
              {displayName}
            </p>
            {displayEmail && (
              <span className={styles.email} title={displayEmail}>
                {displayEmail}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          className={styles.primaryDashboardBtn}
          aria-current={currentRoute === 'dashboard' ? 'page' : undefined}
          onClick={() => onNavigate('dashboard')}
        >
          Dashboard
        </button>
      </div>

      <div className={styles.groups}>
        {productGroups.map((group) => (
          <div key={group.title} className={styles.group}>
            <span className={styles.groupTitle}>{group.title}</span>
            <nav className={styles.navList} aria-label={group.title}>
              {group.routes.map((route) => (
                <button
                  key={route}
                  type="button"
                  className={styles.navButton}
                  aria-current={currentRoute === route ? 'page' : undefined}
                  onClick={() => onNavigate(route)}
                >
                  <span className={styles.dot} aria-hidden="true" />
                  <span>{APP_ROUTES[route].label[locale]}</span>
                </button>
              ))}
            </nav>
          </div>
        ))}
      </div>

      <div className={styles.footer}>
        <div className={styles.balanceBox}>
          <div className={styles.balanceTop}>
            <span>⚡ Balance</span>
            <span className={styles.balancePlan}>{planLabel}</span>
          </div>
          <div className={styles.balanceCreditsRow}>
            <span className={styles.balanceCreditsLabel}>
              {isEn ? 'Available credits' : 'Créditos disponibles'}
            </span>
            <span className={styles.balanceCreditsValue}>
              {credits} {isEn ? 'credits' : 'créditos'}
            </span>
          </div>
        </div>

        <button
          type="button"
          className={styles.upgradeButton}
          onClick={onOpenUpgrade}
        >
          {isEn ? 'Upgrade' : 'Mejorar Plan'}
        </button>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onBackToLanding}
        >
          {isEn ? 'Landing Page' : 'Página de Inicio'}
        </button>

        {isAuthenticated && (
          <button
            type="button"
            className={styles.signOutButton}
            onClick={onLogout}
          >
            {logoutLabel}
          </button>
        )}
      </div>
    </aside>
  );
}
