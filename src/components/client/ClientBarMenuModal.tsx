import {Check, Copy, MessageCircle, Minus, Plus, ShoppingBag, Sparkles, X} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BarMenuCategory, BarMenuExtension} from '../../types/miziki';

interface ClientBarMenuModalProps {
  barName: string;
  menu: BarMenuExtension;
  nickname: string;
  tableLabel: string;
  whatsappPhoneRaw?: string;
  onTableLabelChange: (next: string) => void;
  onClose: () => void;
}

export function normalizeWhatsappPhone(raw: string | undefined): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 7) return null;
  if (digits.startsWith('0') && digits.length <= 10) {
    return `241${digits.slice(1)}`;
  }
  return digits;
}

export const ClientBarMenuModal: React.FC<ClientBarMenuModalProps> = ({
  barName,
  menu,
  nickname,
  tableLabel,
  whatsappPhoneRaw,
  onTableLabelChange,
  onClose,
}) => {
  const availableItems = useMemo(
    () => menu.items.filter((item) => item.available !== false),
    [menu.items]
  );

  const categories = useMemo(() => {
    const present = new Set<BarMenuCategory>();
    availableItems.forEach((item) => present.add(item.category));
    return ['Tout', ...Array.from(present)] as const;
  }, [availableItems]);

  const [selectedCategory, setSelectedCategory] = useState<'Tout' | BarMenuCategory>('Tout');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [orderNote, setOrderNote] = useState('');
  const [copiedOrder, setCopiedOrder] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'Tout') return availableItems;
    return availableItems.filter((item) => item.category === selectedCategory);
  }, [availableItems, selectedCategory]);

  const cartLines = useMemo(
    () =>
      availableItems
        .map((item) => ({
          item,
          qty: quantities[item.id] || 0,
        }))
        .filter((line) => line.qty > 0),
    [availableItems, quantities]
  );

  const totalCount = cartLines.reduce((sum, l) => sum + l.qty, 0);
  const totalAmount = cartLines.reduce(
    (sum, l) => sum + l.qty * Math.max(0, l.item.priceNum || 0),
    0
  );

  const updateQty = (itemId: string, delta: number) => {
    setQuantities((prev) => {
      const nextQty = Math.max(0, Math.min(20, (prev[itemId] || 0) + delta));
      if (nextQty === 0) {
        const clone = {...prev};
        delete clone[itemId];
        return clone;
      }
      return {...prev, [itemId]: nextQty};
    });
  };

  const cleanTable = tableLabel.trim();
  const cleanNick = nickname.trim() || 'Client';
  const normalizedPhone = normalizeWhatsappPhone(whatsappPhoneRaw);

  const orderSummaryText = useMemo(() => {
    const header = `Bonjour ${barName} ! Commande de ${cleanNick}${
      cleanTable ? ` (${cleanTable})` : ''
    } :`;
    if (cartLines.length === 0) {
      return `${header}\n• Merci d’envoyer un serveur à notre table.`;
    }
    const lines = cartLines.map(
      ({item, qty}) =>
        `• ${qty}x ${item.title} (${
          item.priceNum > 0
            ? `${(item.priceNum * qty).toLocaleString('fr-FR')} ${menu.currency}`
            : item.priceLabel
        })`
    );
    const totalLine =
      totalAmount > 0 ? `\nTotal estimé : ${totalAmount.toLocaleString('fr-FR')} ${menu.currency}` : '';
    const noteLine = orderNote.trim() ? `\nNote : ${orderNote.trim()}` : '';
    return `${header}\n${lines.join('\n')}${totalLine}${noteLine}`;
  }, [barName, cleanNick, cleanTable, cartLines, menu.currency, totalAmount, orderNote]);

  const whatsappUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(orderSummaryText)}`
    : null;

  const handleCopyOrder = async () => {
    try {
      await navigator.clipboard.writeText(orderSummaryText);
      setCopiedOrder(true);
      setTimeout(() => setCopiedOrder(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bar-menu-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/85 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/15 bg-[#0A0A0C] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-2 pb-3 border-b border-white/10">
          <div
            className="mx-auto mb-2.5 mt-1 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2
                  id="bar-menu-modal-title"
                  className="truncate font-display text-base font-bold text-white"
                >
                  {menu.headline || 'Mini-carte du bar'}
                </h2>
                <p className="truncate text-xs text-zinc-400">
                  {barName} · Commande directe à la table
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la carte"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {menu.happyHourLabel && (
            <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{menu.happyHourLabel}</span>
            </div>
          )}

          {categories.length > 2 && (
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[36px] shrink-0 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'border-emerald-500 bg-emerald-500 text-black'
                      : 'border-white/10 bg-black text-zinc-300 hover:border-white/25'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Menu List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 py-3.5">
          {filteredItems.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              Aucun article disponible dans cette catégorie pour le moment.
            </p>
          ) : (
            filteredItems.map((item) => {
              const qty = quantities[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors ${
                    qty > 0
                      ? 'border-emerald-500/45 bg-emerald-950/20'
                      : 'border-white/10 bg-black'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                        {item.category}
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-300">
                        {item.priceLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">{item.title}</p>
                    {item.note && <p className="mt-0.5 text-[11px] text-zinc-400">{item.note}</p>}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, -1)}
                          aria-label={`Retirer ${item.title}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-black text-white active:scale-95 cursor-pointer"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[24px] text-center font-mono text-sm font-bold text-white tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, 1)}
                          aria-label={`Ajouter ${item.title}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-black active:scale-95 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 active:scale-95 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Ajouter</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Checkout Footer */}
        <div className="space-y-2.5 border-t border-white/10 bg-[#070709] px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              maxLength={24}
              value={tableLabel}
              onChange={(e) => onTableLabelChange(e.target.value)}
              placeholder="Votre table (ex: Table 4, VIP 2)"
              className="min-h-[42px] rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              maxLength={80}
              value={orderNote}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Précision (glace, goût chicha...)"
              className="min-h-[42px] rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">
              {totalCount > 0
                ? `${totalCount} article${totalCount > 1 ? 's' : ''} sélectionné${
                    totalCount > 1 ? 's' : ''
                  }`
                : 'Ou appelez simplement un serveur'}
            </span>
            {totalAmount > 0 && (
              <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                Total : {totalAmount.toLocaleString('fr-FR')} {menu.currency}
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleCopyOrder()}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              {copiedOrder ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedOrder ? 'Copié' : 'Copier'}</span>
            </button>

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-bold text-black transition-transform hover:bg-emerald-400 active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>
                  {totalCount > 0 ? 'Commander sur WhatsApp' : 'Appeler un serveur'}
                </span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void handleCopyOrder()}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-bold text-black"
              >
                <Copy className="h-4 w-4 shrink-0" />
                <span>Copier pour le serveur</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
