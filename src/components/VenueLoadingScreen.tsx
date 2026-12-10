import React from 'react';
import {BrandMark} from './BrandMark';

interface VenueLoadingScreenProps {
  label?: string;
}

export const VenueLoadingScreen: React.FC<VenueLoadingScreenProps> = ({
  label = 'Connexion en cours...',
}) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#000000] px-6 py-12 text-zinc-200">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandMark size="lg" />
          <p className="mt-4 text-sm font-medium text-zinc-300">{label}</p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0A0A0C] p-5">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-xl bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/15" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-white/10" />
            </div>
          </div>
          <div className="h-1.5 w-full animate-pulse rounded-full bg-red-600/25" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="h-9 animate-pulse rounded-xl bg-white/5" />
            <div className="h-9 animate-pulse rounded-xl bg-white/5" />
          </div>
        </div>
      </div>
    </div>
  );
};
