import { useEffect, useRef, type ComponentType } from 'react';
import { Wordmark } from '../components/Wordmark';
import { Notice } from '../components/ui';
import { BRAND } from '../config/brand';
import { useAppState } from '../persistence/useStore';
import { isInstalled } from './install';
import { CasesPage } from './pages/CasesPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeadlinesPage } from './pages/DeadlinesPage';
import { LogsPage } from './pages/LogsPage';
import { RequestsPage } from './pages/RequestsPage';
import { RulesPage } from './pages/RulesPage';
import { SettingsPage } from './pages/SettingsPage';
import { href, useRoute, type Route } from './router';
import { TabBar } from './TabBar';

export interface PageProps {
  route: Route;
}

interface NavItem {
  page: string;
  label: string;
  component: ComponentType<PageProps>;
}

const NAV: NavItem[] = [
  { page: 'dashboard', label: 'Dashboard', component: DashboardPage },
  { page: 'logs', label: 'Review Work Log', component: LogsPage },
  { page: 'requests', label: 'Additional Hours Requests', component: RequestsPage },
  { page: 'cases', label: 'Cases', component: CasesPage },
  { page: 'deadlines', label: 'Billing Deadlines', component: DeadlinesPage },
  { page: 'rules', label: 'LAO Billing Rules', component: RulesPage },
  { page: 'settings', label: 'Settings', component: SettingsPage },
];

export function App() {
  const state = useAppState();
  const route = useRoute();
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  const item = NAV.find((n) => n.page === route.page);

  useEffect(() => {
    document.title = `${item?.label ?? 'Not found'} | ${BRAND.name}`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [route.page, route.id, item]);

  const hasDemo =
    state.cases.some((c) => c.isDemo) || state.logs.some((l) => l.isDemo) || state.requests.some((r) => r.isDemo);
  const Page = item?.component;

  return (
    <div className="shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="side">
        <div className="side-top">
          <Wordmark href={isInstalled() ? href('dashboard') : '../'} />
        </div>
        <nav aria-label="Workspace">
          <ul>
            {NAV.map((n) => (
              <li key={n.page}>
                <a href={href(n.page)} aria-current={n.page === route.page ? 'page' : undefined}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="side-note">
          Saved on this device only. {BRAND.independence} <a href="../privacy/">Privacy</a> <a href="../terms/">Terms</a>
        </p>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        {hasDemo && (
          <p className="demo-bar">
            <strong>You’re looking at demonstration data.</strong> Anything marked “Demonstration” is made up.{' '}
            <a href={href('settings')}>Remove it in Settings</a>
          </p>
        )}
        {state.status === 'unavailable' && (
          <Notice tone="error" title="This browser isn’t letting Owed save anything">
            You can still use it, but your work will be gone when you close the tab. This usually means a private window, or a
            setting that blocks site data.
          </Notice>
        )}
        {state.saveError && (
          <Notice tone="error" title="Not saved">
            {state.saveError}
          </Notice>
        )}
        {state.status === 'loading' ? (
          <p className="loading" role="status">
            Opening your saved work…
          </p>
        ) : Page ? (
          <Page route={route} />
        ) : (
          <>
            <h1>Page not found</h1>
            <p>
              There’s nothing at that address. <a href={href('dashboard')}>Go to the dashboard</a>
            </p>
          </>
        )}
      </main>
      <TabBar page={route.page} />
    </div>
  );
}
