import {Check, Copy, ExternalLink, Printer, X} from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import React, {useState} from 'react';
import {BrandMark} from './BrandMark';

interface QRCodeModalProps {
  barId: string;
  barName: string;
  onClose: () => void;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({barId, barName, onClose}) => {
  const [copied, setCopied] = useState(false);
  const clientUrl = `${window.location.origin}/?mode=client&bar=${encodeURIComponent(barId)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(clientUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0A0A0C] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-white">QR Code client</h3>
              <p className="truncate text-xs text-zinc-400">{barName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-red-600/35 bg-white">
          <div className="flex items-center justify-between bg-black px-5 py-3">
            <BrandMark size="sm" />
            <span className="truncate font-display text-xs font-semibold text-white">{barName}</span>
          </div>
          <div className="flex flex-col items-center p-6">
            <QRCodeSVG
              value={clientUrl}
              size={212}
              bgColor="#FFFFFF"
              fgColor="#000000"
              level="M"
            />
            <p className="mt-3 font-display text-sm font-bold tracking-tight text-black">
              Scannez pour proposer votre titre
            </p>
            <p className="text-[11px] text-zinc-600">Sans application à installer</p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black px-3 py-2.5 text-xs text-zinc-300 font-mono truncate">
          {clientUrl}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copié' : 'Copier'}</span>
          </button>
          <a
            href={clientUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Ouvrir</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimer</span>
          </button>
        </div>
      </div>
    </div>
  );
};
