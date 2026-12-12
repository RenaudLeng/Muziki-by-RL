import {Check, Plus, ShoppingBag, Sparkles, Trash2} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {
  DEFAULT_MENU_ITEMS,
  MENU_CATEGORIES,
  saveBarMenu,
} from '../../services/venueExtensionsService';
import {BarMenuCategory, BarMenuExtension, BarMenuItem} from '../../types/miziki';

interface RegieBarMenuCardProps {
  barId: string;
  ownerUid: string;
  menu: BarMenuExtension | null;
  hasWhatsappPhone: boolean;
  onMenuSaved: (menu: BarMenuExtension) => void;
  onError: (msg: string) => void;
}

export const RegieBarMenuCard: React.FC<RegieBarMenuCardProps> = ({
  barId,
  ownerUid,
  menu,
  hasWhatsappPhone,
  onMenuSaved,
  onError,
}) => {
  const [enabled, setEnabled] = useState(menu?.enabled ?? false);
  const [headline, setHeadline] = useState(menu?.headline || 'Mini-carte du bar');
  const [currency, setCurrency] = useState(menu?.currency || 'FCFA');
  const [happyHourLabel, setHappyHourLabel] = useState(menu?.happyHourLabel || '');
  const [items, setItems] = useState<BarMenuItem[]>(
    menu?.items?.length ? menu.items : DEFAULT_MENU_ITEMS
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (menu) {
      setEnabled(menu.enabled);
      setHeadline(menu.headline || 'Mini-carte du bar');
      setCurrency(menu.currency || 'FCFA');
      setHappyHourLabel(menu.happyHourLabel || '');
      if (menu.items.length > 0) {
        setItems(menu.items);
      }
    }
  }, [menu]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveBarMenu({
        barId,
        ownerUid,
        enabled,
        headline,
        currency,
        happyHourLabel,
        items,
      });
      onMenuSaved(res.menu);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Enregistrement de la mini-carte impossible.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = () => {
    if (items.length >= 30) return;
    setItems((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}_${prev.length + 1}`,
        category: 'Boissons',
        title: '',
        priceNum: 0,
        priceLabel: '',
        note: '',
        available: true,
      },
    ]);
  };

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-[#0A0A0C] p-5 lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-5 w-5 text-emerald-400" />
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Mini-carte du bar & Commande à table
            </h3>
            <p className="text-xs text-zinc-400">
              Boissons, chichas, tapas & Happy Hour commandables depuis la table vers votre WhatsApp.
            </p>
          </div>
        </div>
        <label className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-white/10 bg-black px-3 text-xs font-medium text-zinc-200 cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 accent-emerald-500"
          />
          <span>Activer sur téléphones</span>
        </label>
      </div>

      {!hasWhatsappPhone && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-[11px] text-amber-200">
          Astuce : ajoutez votre numéro WhatsApp dans <strong>Technique & Réglages</strong> pour que le panier des tables s’ouvre directement chez le serveur (sinon le client peut copier sa commande en 1 clic).
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="text-[11px] text-zinc-400">Titre de la carte</label>
            <input
              type="text"
              maxLength={80}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Mini-carte du bar"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] text-zinc-400">Devise</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="FCFA">FCFA</option>
              <option value="€">€ (EUR)</option>
              <option value="$">$ (USD)</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-zinc-400">Bandeau Happy Hour (optionnel)</label>
            <input
              type="text"
              maxLength={64}
              value={happyHourLabel}
              onChange={(e) => setHappyHourLabel(e.target.value)}
              placeholder="Ex : -20% jusqu'à 21h"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-white/15 bg-black px-3 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-12 items-center gap-2 rounded-xl border border-white/10 bg-black p-2.5"
            >
              <select
                value={item.category}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {...item, category: e.target.value as BarMenuCategory};
                  setItems(next);
                }}
                className="col-span-12 sm:col-span-3 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2 text-xs text-zinc-200"
              >
                {MENU_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={56}
                value={item.title}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {...item, title: e.target.value};
                  setItems(next);
                }}
                placeholder="Article (ex: Mojito Passion)"
                className="col-span-7 sm:col-span-4 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                max={5000000}
                value={item.priceNum || ''}
                onChange={(e) => {
                  const num = Math.max(0, Number(e.target.value) || 0);
                  const next = [...items];
                  next[idx] = {
                    ...item,
                    priceNum: num,
                    priceLabel: num > 0 ? `${num.toLocaleString('fr-FR')} ${currency}` : 'Offert',
                  };
                  setItems(next);
                }}
                placeholder={`Prix (${currency})`}
                className="col-span-5 sm:col-span-2 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-white"
              />
              <input
                type="text"
                maxLength={80}
                value={item.note || ''}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {...item, note: e.target.value};
                  setItems(next);
                }}
                placeholder="Détail court"
                className="col-span-8 sm:col-span-2 min-h-[38px] rounded-lg border border-white/15 bg-[#0A0A0C] px-2.5 text-xs text-zinc-300"
              />
              <div className="col-span-4 sm:col-span-1 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = [...items];
                    next[idx] = {...item, available: !item.available};
                    setItems(next);
                  }}
                  className={`min-h-[36px] rounded-lg px-2 text-[10px] font-semibold cursor-pointer ${
                    item.available
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                      : 'bg-zinc-900 text-zinc-500 border border-white/10'
                  }`}
                  title={item.available ? 'Disponible' : 'Rupture'}
                >
                  {item.available ? 'Dispo' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-zinc-400 hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                  title="Supprimer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {items.length < 30 && (
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 px-3 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ajouter un article</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setItems(DEFAULT_MENU_ITEMS)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Charger exemples</span>
            </button>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
          >
            {savedNotice ? <Check className="h-4 w-4" /> : null}
            <span>
              {savedNotice
                ? 'Carte publiée'
                : saving
                ? 'Publication...'
                : 'Enregistrer la mini-carte'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
};
