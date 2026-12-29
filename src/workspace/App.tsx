import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Wordmark } from '../components/Wordmark';
import { Notice } from '../components/ui';
import { BRAND } from '../config/brand';
import { useAppState } from '../persistence/useStore';
import { CasesPage } from './pages/CasesPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeadlinesPage } from './pages/DeadlinesPage';
import { LogsPage } from './pages/LogsPage';
import { RequestsPage } from './pages/RequestsPage';
import { RulesPage } from './pages/RulesPage';
import { SettingsPage } from './pages/SettingsPage';
import { href, useRoute, type Route } from './router';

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
  const [menuOpen, setMenuOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  const item = NAV.find((n) => n.page === route.page);

  useEffect(() => {
    setMenuOpen(false);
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
          <Wordmark href="../" />
          <button
            type="button"
            className="btn btn-small menu-button"
            aria-expanded={menuOpen}
            aria-controls="workspace-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close menu' : 'Menu'}
          </button>
        </div>
        <nav id="workspace-nav" aria-label="Workspace" className={menuOpen ? 'is-open' : undefined}>
          <ul>
            {NAV.map((n) => (
              <li key={n.page}>
                <a href={href(n.page)} aria-current={n.page === route.page ? 'page' : undefined} onClick={() => setMenuOpen(false)}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className="side-note">Saved in this browser only. {BRAND.independence}</p>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        {hasDemo && (
          <p className="demo-bar">
            <strong>Demonstration data is loaded.</strong> Records marked “Demonstration” are invented examples, not real
            files or LAO information. <a href={href('settings')}>Remove them in Settings</a>
          </p>
        )}
        {state.status === 'unavailable' && (
          <Notice tone="error" title="This browser is not allowing local storage">
            You can still use the workspace, but nothing will be kept when you close this tab. A private window or a strict
            site-data setting is the usual cause.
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
              That address doesn’t match anything in the workspace. <a href={href('dashboard')}>Go to the dashboard</a>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
