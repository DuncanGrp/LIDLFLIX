import React from 'react';
import { ComingSoonSection } from '../components/ComingSoonSection';
import { MediaKind } from '../types/tmdb';

interface ComingSoonPageProps {
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
}

export function ComingSoonPage({ onSelectDetails }: ComingSoonPageProps) {
  return (
    <div className="pb-10">
      <ComingSoonSection onSelectDetails={onSelectDetails} standalone />
    </div>
  );
}
