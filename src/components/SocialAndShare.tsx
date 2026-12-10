import {Check, ChevronDown, Copy, QrCode, Share2, X} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useEffect, useRef, useState} from 'react';
import {useWakeLock} from '../hooks/useWakeLock';
import {BrandMark} from './BrandMark';

export const FacebookLogoIcon: React.FC<{className?: string}> = ({className = 'h-4 w-4'}) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.13c-.3-.04-1.31-.13-2.49-.13-2.46 0-4.15 1.5-4.15 4.26v2.34H7.37v3.2h2.78V22h3.35z" />
  </svg>
);

export const TikTokLogoIcon: React.FC<{className?: string}> = ({className = 'h-4 w-4'}) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
  </svg>
);

export const YouTubeLogoIcon: React.FC<{className?: string}> = ({className = 'h-4 w-4'}) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M23.5 6.2a3 3 0 0 0-2.12-2.13C19.5 3.56 12 3.56 12 3.56s-7.5 0-9.38.51A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.12 2.13c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3 3 0 0 0 2.12-2.13A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8zM9.6 15.6V8.4l6.24 3.6-6.24 3.6z" />
  </svg>
);

/* --- Round borderless original brand logos --- */

export const FacebookRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#1877F2" />
    <path
      fill="#FFFFFF"
      d="M22.2 32V21.1h3.65l.55-4.25H22.2v-2.71c0-1.23.34-2.07 2.11-2.07h2.25V8.26c-.39-.05-1.73-.17-3.28-.17-3.25 0-5.48 1.98-5.48 5.63v3.13h-3.68v4.25h3.68V32h4.4z"
    />
  </svg>
);

export const TikTokRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#141418" />
    <path
      fill="#25F4EE"
      d="M25.6 14.3a5.1 5.1 0 0 1-3.95-4.47h-3.62v14.37a3.04 3.04 0 1 1-2.14-2.9v-3.71a6.75 6.75 0 1 0 5.88 6.69V16.9a8.58 8.58 0 0 0 5 1.6v-3.58a5.1 5.1 0 0 1-1.17-.62z"
      transform="translate(-0.7, -0.7)"
    />
    <path
      fill="#FE2C55"
      d="M25.6 14.3a5.1 5.1 0 0 1-3.95-4.47h-3.62v14.37a3.04 3.04 0 1 1-2.14-2.9v-3.71a6.75 6.75 0 1 0 5.88 6.69V16.9a8.58 8.58 0 0 0 5 1.6v-3.58a5.1 5.1 0 0 1-1.17-.62z"
      transform="translate(0.7, 0.7)"
    />
    <path
      fill="#FFFFFF"
      d="M25.6 14.3a5.1 5.1 0 0 1-3.95-4.47h-3.62v14.37a3.04 3.04 0 1 1-2.14-2.9v-3.71a6.75 6.75 0 1 0 5.88 6.69V16.9a8.58 8.58 0 0 0 5 1.6v-3.58a5.1 5.1 0 0 1-1.17-.62z"
    />
  </svg>
);

export const YouTubeRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#FF0000" />
    <path
      fill="#FFFFFF"
      d="M29.4 15.2a2.5 2.5 0 0 0-1.76-1.77C26.08 13 20 13 20 13s-6.08 0-7.64.43a2.5 2.5 0 0 0-1.76 1.77A26 26 0 0 0 10.18 20a26 26 0 0 0 .42 4.8 2.5 2.5 0 0 0 1.76 1.77C13.92 27 20 27 20 27s6.08 0 7.64-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 29.82 20a26 26 0 0 0-.42-4.8zM18 23.1v-6.2l5.2 3.1-5.2 3.1z"
    />
  </svg>
);

export const WhatsAppRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#25D366" />
    <path
      fill="#FFFFFF"
      d="M20.04 10a9.93 9.93 0 0 0-8.57 14.94L10 30l5.2-1.36A9.93 9.93 0 1 0 20.04 10zm5.79 14.08c-.24.68-1.42 1.3-1.97 1.38-.5.07-1.15.1-1.86-.12-.44-.14-1-.32-1.71-.63-3-1.3-4.96-4.34-5.11-4.54-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.2 1.04-2.5.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.24.6.83 2.07.9 2.22.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.18-.32.4-.45.54-.15.15-.3.32-.13.62.18.3.78 1.28 1.67 2.08 1.15 1.02 2.11 1.34 2.41 1.49.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.75.83 2.05.98.3.15.5.22.57.35.07.12.07.72-.17 1.4z"
    />
  </svg>
);

export const TelegramRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#229ED9" />
    <path
      fill="#FFFFFF"
      d="M17.4 26.9l.35-4.88 8.87-8c.39-.36-.08-.53-.6-.22l-10.97 6.9-4.74-1.49c-1.02-.3-1.03-1 .23-1.5l18.47-7.13c.84-.38 1.65.21 1.33 1.5l-3.15 14.81c-.22 1.05-.86 1.31-1.74.82l-4.77-3.51-2.3 2.23c-.26.26-.48.47-.98.47z"
    />
  </svg>
);

export const XRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#18181B" />
    <path
      fill="#FFFFFF"
      d="M24.6 11h2.9l-6.33 7.23L28.62 29h-5.82l-4.56-5.97L13.01 29h-2.9l6.77-7.74L10.38 11h5.97l4.12 5.45L24.6 11zm-1.02 15.33h1.6L15.48 12.6h-1.72l9.82 13.73z"
    />
  </svg>
);

export const LinkedInRoundLogo: React.FC<{className?: string}> = ({className = 'h-9 w-9'}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#0A66C2" />
    <path
      fill="#FFFFFF"
      d="M15.1 28h-3.6V16.8h3.6V28zm-1.8-12.7a2.08 2.08 0 1 1 0-4.16 2.08 2.08 0 0 1 0 4.16zm15.7 12.7h-3.6v-5.9c0-1.4-.5-2.36-1.76-2.36-.96 0-1.53.65-1.78 1.27-.09.22-.12.53-.12.84V28h-3.6s.05-10.1 0-11.2h3.6v1.58c.48-.74 1.33-1.8 3.24-1.8 2.37 0 4.02 1.54 4.02 4.86V28z"
    />
  </svg>
);

interface ShareChannelOption {
  id: string;
  label: string;
  href: string;
  Logo: React.FC<{className?: string}>;
}

function buildShareChannels(url: string, text: string): ShareChannelOption[] {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(text);
  const encodedFull = encodeURIComponent(`${text} ${url}`);

  return [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodedFull}`,
      Logo: WhatsAppRoundLogo,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      Logo: FacebookRoundLogo,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      Logo: TelegramRoundLogo,
    },
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      Logo: XRoundLogo,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      Logo: LinkedInRoundLogo,
    },
  ];
}

interface ShareDropdownProps {
  url: string;
  title?: string;
  text?: string;
  buttonLabel?: string;
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  fullWidth?: boolean;
}

export const ShareDropdown: React.FC<ShareDropdownProps> = ({
  url,
  title = 'RL-Miziki — Jukebox connecté',
  text = 'Choisissez la musique en direct depuis votre téléphone dans notre salle avec RL-Miziki !',
  buttonLabel = 'Partager l’application',
  align = 'right',
  direction = 'down',
  fullWidth = false,
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const channels = buildShareChannels(url, text);
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1100);
    } catch {
      setOpen(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({title, text, url});
    } catch {
      // User dismissed share sheet
    } finally {
      setOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? 'w-full' : 'inline-block'}`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-red-500/50 hover:bg-white/10 cursor-pointer ${
          fullWidth ? 'w-full' : ''
        }`}
      >
        <span className="inline-flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-white">
            <Share2 className="h-3.5 w-3.5" />
          </span>
          <span>{buttonLabel}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-50 w-64 rounded-2xl bg-[#111114] p-2 shadow-2xl shadow-black/90 ring-1 ring-white/10 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="space-y-0.5">
            {channels.map(({id, label, href, Logo}) => (
              <a
                key={id}
                role="menuitem"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-[42px] items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/[0.08]"
              >
                <Logo className="h-8 w-8 shrink-0" />
                <span>{label}</span>
              </a>
            ))}

            {canNativeShare && (
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleNativeShare()}
                className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left text-sm font-medium text-zinc-100 transition-colors hover:bg-white/[0.08] cursor-pointer"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                  <Share2 className="h-4 w-4" />
                </span>
                <span>TikTok, Instagram, SMS...</span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopy()}
              className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left text-sm font-medium text-zinc-100 transition-colors hover:bg-white/[0.08] cursor-pointer"
            >
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                  copied ? 'bg-emerald-600' : 'bg-zinc-700'
                }`}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </span>
              <span className={copied ? 'text-emerald-300' : ''}>
                {copied ? 'Lien copié !' : 'Copier le lien'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface ShareAppModalProps {
  url: string;
  title?: string;
  description?: string;
  shareText?: string;
  showQrCode?: boolean;
  qrVenueName?: string;
  tableOption?: {
    label: string;
    enabled: boolean;
    onToggle: (next: boolean) => void;
  };
  onClose: () => void;
}

export const ShareAppModal: React.FC<ShareAppModalProps> = ({
  url,
  title = 'Partager RL-Miziki',
  description = 'Faites découvrir l’application à vos amis, clients ou gérants sur leurs réseaux.',
  shareText = 'Découvrez RL-Miziki : chacun choisit sa musique à tour de rôle depuis son téléphone !',
  showQrCode = true,
  qrVenueName,
  tableOption,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  // Keep the client's phone screen awake while a neighbor scans the QR code
  useWakeLock(showQrCode);

  const channels = buildShareChannels(url, shareText);
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({title, text: shareText, url});
    } catch {
      // Cancelled
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-[#0E0E11] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <h3 id="share-modal-title" className="font-display text-base font-bold text-white">
                {title}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showQrCode && (
          <div className="mt-4 flex flex-col items-center rounded-2xl border border-white/10 bg-black/75 px-4 py-4 text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
              <QrCode className="h-3.5 w-3.5" />
              <span>Faites scanner votre écran à votre voisin</span>
            </div>
            {qrVenueName && (
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Accès direct à <span className="font-medium text-zinc-200">{qrVenueName}</span>
                {tableOption?.label.trim() && tableOption.enabled
                  ? ` · ${tableOption.label.trim()}`
                  : ''}
              </p>
            )}

            <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-lg">
              <QRCodeSVG
                value={url}
                size={184}
                bgColor="#FFFFFF"
                fgColor="#000000"
                level="M"
              />
            </div>

            <p className="mt-2.5 text-[11px] text-zinc-400">
              Appareil photo du téléphone · aucune application à installer
            </p>

            {tableOption && tableOption.label.trim() !== '' && (
              <button
                type="button"
                role="switch"
                aria-checked={tableOption.enabled}
                onClick={() => tableOption.onToggle(!tableOption.enabled)}
                className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-xs transition-colors hover:border-red-500/40 cursor-pointer"
              >
                <span className="text-zinc-200">
                  Associer ma table (<strong className="text-white">{tableOption.label.trim()}</strong>)
                </span>
                <span
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    tableOption.enabled ? 'bg-red-600 justify-end' : 'bg-zinc-700 justify-start'
                  }`}
                >
                  <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            )}
          </div>
        )}

        <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4">
          {channels.map(({id, label, href, Logo}) => (
            <a
              key={id}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col items-center gap-1.5 rounded-xl py-1.5 text-center transition-transform hover:scale-105"
            >
              <Logo className="h-11 w-11 shadow-md" />
              <span className="text-[11px] font-medium text-zinc-300 group-hover:text-white">
                {label}
              </span>
            </a>
          ))}

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="group flex flex-col items-center gap-1.5 rounded-xl py-1.5 text-center transition-transform hover:scale-105 cursor-pointer"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-red-600 text-white shadow-md">
                <Share2 className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-medium text-zinc-300 group-hover:text-white">
                Plus...
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="group flex flex-col items-center gap-1.5 rounded-xl py-1.5 text-center transition-transform hover:scale-105 cursor-pointer"
          >
            <span
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md ${
                copied ? 'bg-emerald-600' : 'bg-zinc-700'
              }`}
            >
              {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
            </span>
            <span
              className={`text-[11px] font-medium ${
                copied ? 'text-emerald-300' : 'text-zinc-300 group-hover:text-white'
              }`}
            >
              {copied ? 'Copié' : 'Copier'}
            </span>
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-black/70 px-3.5 py-2.5 text-xs text-zinc-400">
          <span className="truncate font-mono">{url}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="shrink-0 font-semibold text-red-400 hover:text-red-300 cursor-pointer"
          >
            {copied ? 'Copié' : 'Copier'}
          </button>
        </div>
      </div>
    </div>
  );
};
