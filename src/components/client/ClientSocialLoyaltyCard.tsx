import {ExternalLink, Instagram, Music2, Share2, Star, X} from 'lucide-react';
import React from 'react';
import {normalizeVenueExternalUrl} from '../../services/venueExtensionsService';
import {BarSocialExtension} from '../../types/miziki';

interface ClientSocialLoyaltyCardProps {
  barName: string;
  social: BarSocialExtension | null | undefined;
  compact?: boolean;
  onDismiss?: () => void;
}

export const ClientSocialLoyaltyCard: React.FC<ClientSocialLoyaltyCardProps> = ({
  barName,
  social,
  compact = false,
  onDismiss,
}) => {
  if (!social?.enabled) return null;

  const googleUrl = normalizeVenueExternalUrl(social.googleReviewUrl);
  const instagramUrl = normalizeVenueExternalUrl(social.instagramUrl);
  const tiktokUrl = normalizeVenueExternalUrl(social.tiktokUrl);
  const facebookUrl = normalizeVenueExternalUrl(social.facebookUrl);

  if (!googleUrl && !instagramUrl && !tiktokUrl && !facebookUrl) {
    return null;
  }

  return (
    <section
      className={`rounded-2xl border border-amber-500/30 bg-[#0A0A0C] ${
        compact ? 'p-3.5' : 'mb-4 p-4'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-white">
            {social.headline || `Vous passez une bonne soirée chez ${barName} ?`}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Soutenez l’établissement en 1 clic entre deux sons.
          </p>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fermer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {googleUrl && (
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-bold text-black hover:bg-amber-400 whitespace-nowrap"
          >
            <Star className="h-3.5 w-3.5 fill-current" />
            <span>Noter sur Google</span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>
        )}
        {instagramUrl && (
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-pink-500/35 bg-pink-500/10 px-3.5 text-xs font-semibold text-pink-200 hover:bg-pink-500/20 whitespace-nowrap"
          >
            <Instagram className="h-3.5 w-3.5" />
            <span>Instagram</span>
          </a>
        )}
        {tiktokUrl && (
          <a
            href={tiktokUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap"
          >
            <Music2 className="h-3.5 w-3.5" />
            <span>TikTok</span>
          </a>
        )}
        {facebookUrl && (
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Facebook</span>
          </a>
        )}
      </div>
    </section>
  );
};
