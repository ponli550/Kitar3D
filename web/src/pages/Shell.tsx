import type { ReactNode } from 'react';
import { SmallScreenNotice } from '../components/SmallScreenNotice';
import './pages.css';

export type Route = 'about' | 'item' | 'assets' | 'settings';
const NAV: { route: Route; href: string; label: string }[] = [
  { route: 'about', href: '#/', label: 'What it is' },
  { route: 'item', href: '#/item', label: 'One item' },
  { route: 'assets', href: '#/assets', label: 'Asset list' },
  { route: 'settings', href: '#/settings', label: 'Settings' },
];

/** The frame around every page: name, the two ways in, and what the server is running on. */
export function Shell({ route, server, children }: { route: Route; server?: { llm: string } | 'down' | null; children: ReactNode }) {
  return (
    <div className="k-shell">
      <SmallScreenNotice />
      <header className="k-shell__bar">
        <a className="k-shell__mark" href="#/">Kitar3D<span>Snap. Kitar. Jangan buang.</span></a>
        <nav aria-label="Main">
          <ul className="k-shell__nav">
            {NAV.map(n => <li key={n.route}><a href={n.href} aria-current={route === n.route ? 'page' : undefined}>{n.label}</a></li>)}
          </ul>
        </nav>
        <span className={`k-shell__server${server === 'down' ? ' k-shell__server--down' : ''}`} role="status">
          {server == null ? 'server: checking' : server === 'down' ? 'server: not reachable' : `server: on · AI: ${server.llm === 'mock' ? 'stand-in (no key)' : server.llm}`}
        </span>
      </header>
      <main className="k-shell__main">{children}</main>
    </div>
  );
}
