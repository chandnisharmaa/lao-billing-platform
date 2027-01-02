import { useEffect, useState } from 'react';
import { href } from './router';

const ICONS = {
  dashboard: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
  logs: 'M6 4h8l4 4v12H6zM14 4v4h4M9 12h6M9 15.5h6',
  requests: 'M12 4a8 8 0 1 0 8 8M12 8v4l3 2M18 3v6M15 6h6',
  deadlines: 'M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
} as const;

const TABS: { page: keyof typeof ICONS; label: string }[] = [
  { page: 'dashboard', label: 'Home' },
  { page: 'logs', label: 'Logs' },
  { page: 'requests', label: 'Hours' },
  { page: 'deadlines', label: 'Deadlines' },
];

const MORE = [
  { page: 'cases', label: 'Cases' },
  { page: 'rules', label: 'LAO billing rules' },
  { page: 'settings', label: 'Settings' },
];

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Navigation on a phone: four main places within reach of a thumb, the rest under More. */
export function TabBar({ page }: { page: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [page]);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  const inMore = MORE.some((m) => m.page === page);
  return (
    <>
      {open && <div className="more-shade" onClick={() => setOpen(false)} />}
      <nav className="tabbar" aria-label="Main">
        {open && (
          <ul id="more-menu" className="more-menu">
            {MORE.map((m) => (
              <li key={m.page}>
                <a href={href(m.page)} aria-current={m.page === page ? 'page' : undefined} onClick={() => setOpen(false)}>
                  {m.label}
                </a>
              </li>
            ))}
            <li>
              <a href="../">Tenths website</a>
            </li>
          </ul>
        )}
        <ul className="tabs-row">
          {TABS.map((t) => (
            <li key={t.page}>
              <a href={href(t.page)} aria-current={t.page === page ? 'page' : undefined} onClick={() => setOpen(false)}>
                <Icon name={t.page} />
                {t.label}
              </a>
            </li>
          ))}
          <li>
            <button type="button" aria-expanded={open} aria-controls="more-menu" className={inMore ? 'is-current' : undefined} onClick={() => setOpen(!open)}>
              <Icon name="more" />
              More
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
