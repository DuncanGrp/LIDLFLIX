import React from 'react';
import { ComingSoonSection } from '../components/ComingSoonSection';
import { MediaKind } from '../types/tmdb';

interface ComingSoonPageProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
}

export function ComingSoonPage({ onSelectDetails }: ComingSoonPageProps) {
  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-8 pb-20 space-y-8">
      <ComingSoonSection onSelectDetails={onSelectDetails} standalone />
    </div>
  );
}
