import { useRef } from 'react';
import { Wordmark } from '../components/Wordmark';
import { BRAND, BUSINESS } from '../config/brand';
import { useReveal } from './useReveal';
import { AdditionalHours } from './sections/AdditionalHours';
import { DeadlinesSection } from './sections/DeadlinesSection';
import { FinalCall } from './sections/FinalCall';
import { Hero } from './sections/Hero';
import { Privacy } from './sections/Privacy';
import { Problem } from './sections/Problem';
import { ReviewSection } from './sections/ReviewSection';

export const WORKSPACE_URL = './workspace/';

export function MarketingPage() {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  return (
    <div ref={root} className="site">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap site-header-row">
          <Wordmark href="./" />
          <nav aria-label="Main">
            <a href="#review" className="site-nav-link">Check a log</a>
            <a href="#hours" className="site-nav-link">Ask for more hours</a>
            <a href="#deadlines" className="site-nav-link">Deadlines</a>
            <a href="#privacy" className="site-nav-link">Privacy</a>
            <a href={WORKSPACE_URL} className="btn btn-small">
              Open {BRAND.name}
            </a>
          </nav>
        </div>
      </header>
      <main id="main">
        <Hero />
        <Problem />
        <ReviewSection />
        <AdditionalHours />
        <DeadlinesSection />
        <Privacy />
        <FinalCall />
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <nav aria-label="Policies and help">
            <a href="./privacy/">Privacy</a>
            <a href="./terms/">Terms</a>
            <a href="./privacy/#cookies">Cookies</a>
            <a href="./accessibility/">Accessibility</a>
            <a href={BUSINESS.issues} rel="noopener noreferrer">Report a problem</a>
            <a href="./licences.txt">Open source licences</a>
          </nav>
          <p>
            {BRAND.independence} {BRAND.notAdvice}
          </p>
        </div>
      </footer>
    </div>
  );
}
