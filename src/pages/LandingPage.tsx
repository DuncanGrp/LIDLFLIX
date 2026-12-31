import { useEffect, useRef } from 'react';
import {
  getAdvisoryDocumentTitle,
  type AdvisoryRoute,
} from '../components/advisory/advisoryData';
import {
  AdvisoryFooter,
  AdvisoryHeader,
} from '../components/advisory/AdvisoryShared';
import {
  AdvisoryCaseStudiesView,
  AdvisoryCaseStudyDetailView,
  AdvisoryHomeView,
  AdvisoryInsightDetailView,
  AdvisoryInsightsView,
  AdvisoryServicesView,
} from '../components/advisory/AdvisoryPages';
import {
  AdvisoryAboutView,
  AdvisoryCareersView,
  AdvisoryContactView,
  AdvisoryLegalView,
  AdvisoryPortalView,
} from '../components/advisory/AdvisoryFirmPages';
import { AdvisoryToolsView } from '../components/advisory/AdvisoryToolsView';

interface LandingPageProps {
  route: AdvisoryRoute;
  onNavigate: (next: AdvisoryRoute) => void;
  onEnterSite: () => void;
}

export function LandingPage({ route, onNavigate, onEnterSite }: LandingPageProps) {
  const logoTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  // Sync browser tab title to the active Alder & Finch page
  useEffect(() => {
    document.title = getAdvisoryDocumentTitle(route);
  }, [route]);

  // Single click returns to Alder & Finch Home (or scrolls to top);
  // 3 quick clicks on the top-left wordmark discreetly unlock the hidden site from any page.
  const handleBrandClick = () => {
    const now = Date.now();
    if (now - logoTapRef.current.lastTap < 1100) {
      logoTapRef.current.count += 1;
    } else {
      logoTapRef.current.count = 1;
    }
    logoTapRef.current.lastTap = now;

    if (logoTapRef.current.count >= 3) {
      logoTapRef.current.count = 0;
      onEnterSite();
      return;
    }

    if (route.page !== 'home') {
      onNavigate({ page: 'home' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="advisory-site min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A] antialiased selection:bg-[#1E3A5F] selection:text-white">
      <AdvisoryHeader
        currentRoute={route}
        onNavigate={onNavigate}
        onBrandClick={handleBrandClick}
      />

      <main className="flex-1">
        {route.page === 'home' && <AdvisoryHomeView onNavigate={onNavigate} />}
        {route.page === 'services' && (
          <AdvisoryServicesView
            key={route.focusSlug || 'all'}
            focusSlug={route.focusSlug}
            onNavigate={onNavigate}
          />
        )}
        {route.page === 'tools' && (
          <AdvisoryToolsView
            key={route.activeTool || 'mortgage'}
            initialTool={route.activeTool}
            onNavigate={onNavigate}
          />
        )}
        {route.page === 'case-studies' && <AdvisoryCaseStudiesView onNavigate={onNavigate} />}
        {route.page === 'case-study-detail' && (
          <AdvisoryCaseStudyDetailView slug={route.slug} onNavigate={onNavigate} />
        )}
        {route.page === 'insights' && <AdvisoryInsightsView onNavigate={onNavigate} />}
        {route.page === 'insight-detail' && (
          <AdvisoryInsightDetailView slug={route.slug} onNavigate={onNavigate} />
        )}
        {route.page === 'about' && <AdvisoryAboutView onNavigate={onNavigate} />}
        {route.page === 'careers' && <AdvisoryCareersView onNavigate={onNavigate} />}
        {route.page === 'contact' && (
          <AdvisoryContactView
            prefillScope={route.prefillScope}
            prefillSummary={route.prefillSummary}
          />
        )}
        {route.page === 'portal' && <AdvisoryPortalView onNavigate={onNavigate} />}
        {route.page === 'privacy' && <AdvisoryLegalView kind="privacy" onNavigate={onNavigate} />}
        {route.page === 'terms' && <AdvisoryLegalView kind="terms" onNavigate={onNavigate} />}
      </main>

      <AdvisoryFooter onNavigate={onNavigate} />
    </div>
  );
}
