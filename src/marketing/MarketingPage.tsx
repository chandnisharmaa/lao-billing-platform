import { useRef } from 'react';
import { Wordmark } from '../components/Wordmark';
import { BRAND } from '../config/brand';
import { TryButton } from './TryButton';
import { useReveal } from './useReveal';
import { AdditionalHours } from './sections/AdditionalHours';
import { DeadlinesSection } from './sections/DeadlinesSection';
import { FinalCall } from './sections/FinalCall';
import { Hero } from './sections/Hero';
import { Privacy } from './sections/Privacy';
import { Problem } from './sections/Problem';
import { ReviewSection } from './sections/ReviewSection';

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
            <a href="#review" className="site-nav-link">How it works</a>
            <a href="#privacy" className="site-nav-link">Privacy</a>
            <TryButton />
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
          <p>{BRAND.independence} It doesn’t give legal advice.</p>
          <nav aria-label="Policies and help">
            <a href="./privacy/">Privacy</a>
            <a href="./terms/">Terms</a>
            <a href="./accessibility/">Accessibility</a>
            <a href="./privacy/#contact">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
