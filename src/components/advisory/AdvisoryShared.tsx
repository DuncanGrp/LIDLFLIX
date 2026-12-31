import { useState } from 'react';
import { Building2, Menu, X } from 'lucide-react';
import heroOfficeImg from '../../assets/images/hero_realty_office_1798737345.png';
import rowhouseImg from '../../assets/images/greystone_rowhouse_1798737345.png';
import livingRoomImg from '../../assets/images/staged_living_room_1798737342.png';
import kitchenImg from '../../assets/images/renovated_kitchen_1798737343.png';
import commercialCornerImg from '../../assets/images/commercial_corner_1798737345.png';
import apartmentBuildingImg from '../../assets/images/apartment_building_1798737392.png';
import type { AdvisoryPhotoKey, AdvisoryRoute } from './advisoryData';

export const ADVISORY_PHOTOS: Record<AdvisoryPhotoKey, string> = {
  heroOffice: heroOfficeImg,
  rowhouse: rowhouseImg,
  livingRoom: livingRoomImg,
  kitchen: kitchenImg,
  commercialCorner: commercialCornerImg,
  apartmentBuilding: apartmentBuildingImg,
};

export function ResilientPhoto({
  photoKey,
  alt,
  aspectClass,
  fallbackTitle,
  fallbackSubtitle,
}: {
  photoKey: AdvisoryPhotoKey;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = ADVISORY_PHOTOS[photoKey];

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-xl border border-slate-200 bg-slate-100`}
    >
      {failed ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/70">
          <Building2 className="w-8 h-8 text-slate-400 mb-3" aria-hidden="true" />
          <p className="font-display text-sm font-semibold text-slate-700">{fallbackTitle}</p>
          <p className="text-xs text-slate-500 mt-1">{fallbackSubtitle}</p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}

const PRIMARY_NAV_ITEMS: Array<{
  label: string;
  route: AdvisoryRoute;
  matchPages: AdvisoryRoute['page'][];
}> = [
  { label: 'Services', route: { page: 'services' }, matchPages: ['services'] },
  { label: 'Tools', route: { page: 'tools' }, matchPages: ['tools'] },
  {
    label: 'Case Studies',
    route: { page: 'case-studies' },
    matchPages: ['case-studies', 'case-study-detail'],
  },
  {
    label: 'Insights',
    route: { page: 'insights' },
    matchPages: ['insights', 'insight-detail'],
  },
  { label: 'About', route: { page: 'about' }, matchPages: ['about', 'careers'] },
];

export function AdvisoryHeader({
  currentRoute,
  onNavigate,
  onBrandClick,
}: {
  currentRoute: AdvisoryRoute;
  onNavigate: (next: AdvisoryRoute) => void;
  onBrandClick: () => void;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (next: AdvisoryRoute) => {
    setMobileMenuOpen(false);
    onNavigate(next);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onBrandClick();
          }}
          className="font-display text-lg font-bold tracking-[-0.02em] text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A5F] rounded"
        >
          Alder &amp; Finch
        </button>

        {/* Zone 2: 5 Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = item.matchPages.includes(currentRoute.page);
            return (
              <button
                key={item.label}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNav(item.route)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-slate-900 font-semibold border-[#1E3A5F]'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav({ page: 'contact' })}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book a Consultation
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-1">
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className={`block w-full text-left py-2.5 text-sm font-medium cursor-pointer ${
              currentRoute.page === 'home' ? 'text-[#1E3A5F] font-semibold' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Home
          </button>
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = item.matchPages.includes(currentRoute.page);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left py-2.5 text-sm font-medium cursor-pointer ${
                  isActive ? 'text-[#1E3A5F] font-semibold' : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav({ page: 'careers' })}
            className={`block w-full text-left py-2.5 text-sm font-medium cursor-pointer ${
              currentRoute.page === 'careers' ? 'text-[#1E3A5F] font-semibold' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Careers
          </button>
          <button
            type="button"
            onClick={() => handleNav({ page: 'portal' })}
            className={`block w-full text-left py-2.5 text-sm font-medium cursor-pointer ${
              currentRoute.page === 'portal' ? 'text-[#1E3A5F] font-semibold' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Client Portal
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleNav({ page: 'contact' })}
              className="w-full px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium cursor-pointer"
            >
              Book a Consultation
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

export function AdvisoryFooter({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  return (
    <footer className="bg-[#F7F8FA] border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-slate-200">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-base font-bold text-slate-900">
              Alder &amp; Finch Realty
            </p>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              Independent Chicago real estate brokerage for buyers, sellers, investors, and
              property owners—residential sales, investment advisory, and leasing under one roof.
            </p>
            <p className="text-xs text-slate-500 pt-1">
              410 West Monroe Street, Suite 600, Chicago, IL 60606 &middot; (312) 555-0194
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900">Practice</p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'buyer-representation' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Buyer Advisory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'seller-strategy' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Seller Advisory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ page: 'services', focusSlug: 'investment-property' })
                  }
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Investment Advisory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'property-management' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Management &amp; Leasing
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-xs font-semibold text-slate-900">Firm</p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'about' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  About &amp; Partners
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'case-studies' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Case Studies
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'insights' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Market Insights
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'careers' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Careers
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-xs font-semibold text-slate-900">Client Resources</p>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'tools' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Mortgage &amp; Rental Yield Calculators
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Book a Consultation
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'portal' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Client Engagement Portal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'privacy' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'terms' })}
                  className="hover:text-slate-900 transition-colors cursor-pointer text-left"
                >
                  Terms of Engagement
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            &copy; {new Date().getFullYear()} Alder &amp; Finch Realty LLC. All rights reserved.
          </p>
          <p>Chicago &middot; Oak Park &middot; Equal Housing Opportunity</p>
        </div>
      </div>
    </footer>
  );
}
