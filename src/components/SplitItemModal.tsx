import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Check,
  Sparkles,
  ShieldAlert,
  Tag as TagIcon,
  Clock,
  TrendingUp,
  Coins,
} from 'lucide-react';
import type { ExpenseLimit, NecessityLevel } from '../types';
import { formatCurrency, evaluateFormula, isFormulaExpression } from '../utils/formatters';
import { withParentTags, type TagParentsMap } from '../utils/tagHierarchy';
import { TagChips } from './TagChips';

export interface SplitItemData {
  id: string;
  name: string;
  amount: number;
  amountInput: string;
  idealAmount?: number;
  categoryId: string;
  subcategoryId: string;
  necessity: NecessityLevel;
  limitId: string;
  tags: string[];
  title: string;
  /** If this row was split from a non-Kalan row, deducts from that row's amount */
  deductFromId?: string;
}

const NECESSITY_OPTIONS: { id: NecessityLevel; label: string; desc: string; color: string }[] = [
  { id: 'Fizyolojik', label: 'Fizyolojik', desc: 'Mutfak, gıda, su, sağlık', color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/40' },
  { id: 'Temel', label: 'Temel', desc: 'Kira, fatura, ulaşım', color: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/40' },
  { id: 'Makul', label: 'Makul', desc: 'Sinema, kitap, sosyal hayat', color: 'from-indigo-500/20 to-purple-500/20 text-indigo-300 border-indigo-500/40' },
  { id: 'Kaçınılabilir', label: 'Kaçınılabilir', desc: 'Ertelenemez olmayan harcamalar', color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/40' },
  { id: 'İsraf', label: 'İsraf', desc: 'Kaçınılması gereken lüks/tüketim', color: 'from-rose-500/20 to-red-500/20 text-rose-400 border-rose-500/40' },
  { id: 'Tanımsız', label: 'Tanımsız', desc: 'Belirtilmemiş / nötr', color: 'from-slate-700/20 to-slate-800/20 text-slate-400 border-slate-700' },
];

interface SplitItemModalProps {
  isOpen: boolean;
  item: SplitItemData | null;
  rowLabel: string;
  isRemainingRow: boolean;
  isOpportunity?: boolean;
  limits: ExpenseLimit[];
  tagParents: TagParentsMap;
  allKnownTags: string[];
  recentTags: string[];
  topTags: string[];
  onClose: () => void;
  onSave: (updated: Partial<SplitItemData>, newAmountStr?: string) => void;
}

export const SplitItemModal: React.FC<SplitItemModalProps> = ({
  isOpen,
  item,
  rowLabel,
  isRemainingRow,
  isOpportunity = false,
  limits,
  tagParents,
  allKnownTags,
  recentTags,
  topTags,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [idealAmountInput, setIdealAmountInput] = useState('');
  const [necessity, setNecessity] = useState<NecessityLevel>('Tanımsız');
  const [limitId, setLimitId] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    if (isOpen && item) {
      setTitle(item.title || '');
      setAmountInput(item.amountInput || (item.amount > 0 ? String(item.amount) : ''));
      setIdealAmountInput(item.idealAmount !== undefined ? String(item.idealAmount) : '');
      setNecessity(item.necessity || 'Tanımsız');
      setLimitId(item.limitId || '');
      setTags([...(item.tags || [])]);
      setTagInput('');
    }
  }, [isOpen, item]);

  const matchingSuggestions = useMemo(() => {
    const query = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!query) return [];
    return allKnownTags
      .filter(t => t.includes(query) && !tags.includes(t))
      .slice(0, 8);
  }, [tagInput, allKnownTags, tags]);

  const handleAddTag = (tagToAdd: string) => {
    const formatted = tagToAdd.trim().toLowerCase().replace(/^#/, '');
    if (formatted && !tags.includes(formatted)) {
      const baseTags = formatted !== 'etiketsiz' ? tags.filter(t => t !== 'etiketsiz') : tags;
      const nextTags = withParentTags([...baseTags, formatted], tagParents);
      setTags(nextTags);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(prev => prev.filter(t => t !== tagToRemove));
  };

  const handleRemoveTagGroup = (parent: string, children: string[]) => {
    const toRemove = new Set([parent, ...children]);
    setTags(prev => prev.filter(t => !toRemove.has(t)));
  };

  const handleApply = () => {
    let resolvedAmountStr = amountInput;
    if (isFormulaExpression(amountInput)) {
      const val = evaluateFormula(amountInput);
      if (!isNaN(val) && val >= 0) {
        resolvedAmountStr = String(val);
      }
    }

    const parsedIdeal = idealAmountInput.trim() ? evaluateFormula(idealAmountInput) : NaN;
    const validIdeal = !isOpportunity && !isNaN(parsedIdeal) && parsedIdeal >= 0 ? parsedIdeal : undefined;

    onSave(
      {
        title: title.trim(),
        name: title.trim() || rowLabel,
        idealAmount: validIdeal,
        necessity: isOpportunity ? 'Tanımsız' : necessity,
        limitId,
        tags,
      },
      resolvedAmountStr
    );
    onClose();
  };

  if (!isOpen || !item) return null;

  const previewAmount = evaluateFormula(amountInput);
  const displayAmount = !isNaN(previewAmount) && previewAmount >= 0 ? previewAmount : item.amount;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-slate-900 border border-teal-500/40 rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0 bg-slate-900/95">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              isRemainingRow
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : 'bg-teal-500/15 border-teal-500/40 text-teal-400'
            }`}>
              <Coins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {title.trim() || (isRemainingRow ? 'Kalan' : 'Ayrım Detayları')}
                </h3>
                <span className="text-xs font-black px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  {formatCurrency(displayAmount)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Tutar, tasarruf seviyesi, limit ve etiket atamalarını belirleyin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
          {/* Başlık ve Tutar Yan Yana */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-7">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Başlık
              </label>
              <input
                type="text"
                placeholder={isRemainingRow ? 'Kalan' : 'Örn: Temel gıda...'}
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800/90 border border-slate-700 focus:border-teal-400 rounded-xl text-xs text-white placeholder-slate-500 outline-none"
              />
            </div>

            <div className="col-span-5">
              <label className="block text-xs font-medium text-emerald-400 mb-1">
                Tutar (TL)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amountInput}
                  onChange={e => setAmountInput(e.target.value)}
                  className="w-full px-3 py-2 pr-8 bg-slate-800/90 border border-emerald-500/40 focus:border-emerald-400 rounded-xl text-xs font-bold text-right text-white outline-none"
                />
                <span className="absolute right-2.5 top-2 text-[11px] text-emerald-400 font-bold pointer-events-none">
                  TL
                </span>
              </div>
            </div>
          </div>

          {/* Olabilirdi (İdeal Tutar) - Fırsat HARİCİNDE görünür */}
          {!isOpportunity && (() => {
            const parsedIdeal = idealAmountInput.trim() ? evaluateFormula(idealAmountInput) : NaN;
            const hasDiff = !isNaN(parsedIdeal) && parsedIdeal >= 0 && displayAmount > parsedIdeal;
            return (
              <div className="p-2.5 bg-amber-500/10 rounded-xl border border-amber-500/30 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-amber-300">
                    🎯 Aslında Olabilirdi (İsteğe Bağlı)
                  </label>
                  <div className="relative w-28 shrink-0">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Örn: 700"
                      value={idealAmountInput}
                      onChange={e => setIdealAmountInput(e.target.value)}
                      className="w-full px-2.5 py-1 pr-7 bg-slate-900/90 border border-amber-500/40 focus:border-amber-400 rounded-lg text-xs font-bold text-right text-amber-200 placeholder-slate-500 outline-none"
                    />
                    <span className="absolute right-2 top-1 text-[10px] text-amber-400 font-bold pointer-events-none">TL</span>
                  </div>
                </div>
                {hasDiff && (
                  <p className="text-[10px] text-amber-200/90">
                    Fark: <b>{formatCurrency(displayAmount - parsedIdeal)}</b> tasarruf edilebilirdi.
                  </p>
                )}
              </div>
            );
          })()}

          {/* Tasarruf / İhtiyaç Seviyesi (Fırsat türünde sorulmaz) */}
          {!isOpportunity && (
            <div className="p-2.5 bg-slate-800/40 rounded-xl border border-slate-800 space-y-1.5">
              <label className="block text-xs font-medium text-slate-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-teal-400 font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  Tasarruf / İhtiyaç Seviyesi
                </span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {NECESSITY_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNecessity(opt.id)}
                    className={`p-1.5 rounded-lg border text-left transition-all ${
                      necessity === opt.id
                        ? `bg-gradient-to-br ${opt.color} shadow-sm border-teal-400/80 font-bold`
                        : 'bg-slate-800/70 border-slate-700/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] leading-tight">{opt.label}</div>
                    <div className="text-[9px] opacity-70 truncate mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bütçe Limiti Eşle */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-300 flex items-center space-x-1">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Bütçe Limiti Eşle</span>
              </label>
              {(() => {
                const selectedLimit = limits.find(lim => lim.id === limitId);
                if (!selectedLimit) return null;
                const ratio = selectedLimit.targetAmount > 0
                  ? (selectedLimit.spentAmount / selectedLimit.targetAmount) * 100
                  : 0;
                const pct = Math.round(ratio);
                let badgeColor = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
                if (pct >= 80) badgeColor = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
                else if (pct >= 50) badgeColor = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                return (
                  <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${badgeColor}`}>
                    %{pct} • {formatCurrency(selectedLimit.spentAmount)} / {formatCurrency(selectedLimit.targetAmount)}
                  </span>
                );
              })()}
            </div>
            <select
              value={limitId}
              onChange={e => setLimitId(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-800/90 border border-slate-700 focus:border-teal-400 rounded-xl text-xs text-white outline-none"
            >
              <option value="">Limit Yok</option>
              {limits.map(lim => {
                const ratio = lim.targetAmount > 0 ? (lim.spentAmount / lim.targetAmount) * 100 : 0;
                const pct = Math.round(ratio);
                const statusSymbol = pct >= 80 ? '🔴' : pct >= 50 ? '🟡' : '🟢';
                return (
                  <option key={lim.id} value={lim.id}>
                    {statusSymbol} {lim.name} — %{pct} ({formatCurrency(lim.spentAmount)} / {formatCurrency(lim.targetAmount)})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Etiketler */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300 flex items-center justify-between">
              <span className="flex items-center space-x-1">
                <TagIcon className="w-3.5 h-3.5 text-teal-400" />
                <span>Etiketler</span>
              </span>
              {tags.length > 0 && (
                <span className="text-[10px] text-teal-400/80 font-normal">
                  {tags.length} etiket seçildi
                </span>
              )}
            </label>

            <div className="relative">
              <div className="flex space-x-1.5">
                <input
                  type="text"
                  placeholder="Etiket yazıp ekleyin..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (matchingSuggestions.length > 0 && !allKnownTags.includes(tagInput.trim().toLowerCase())) {
                        handleAddTag(matchingSuggestions[0]);
                      } else {
                        handleAddTag(tagInput);
                      }
                    }
                  }}
                  className="flex-1 px-3 py-1.5 bg-slate-800/90 border border-slate-700 focus:border-teal-400 rounded-xl text-xs text-white outline-none placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => handleAddTag(tagInput)}
                  className="px-3 py-1.5 bg-teal-500/15 text-teal-300 border border-teal-500/30 rounded-xl text-xs font-semibold hover:bg-teal-500/25 transition-all shrink-0"
                >
                  Ekle
                </button>
              </div>

              {matchingSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-slate-900/95 border border-teal-500/30 rounded-xl shadow-xl p-1.5 flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                  {matchingSuggestions.map(suggested => (
                    <button
                      key={suggested}
                      type="button"
                      onClick={() => handleAddTag(suggested)}
                      className="px-2 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 text-xs font-medium border border-teal-500/40 transition-all"
                    >
                      #{suggested} +
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <TagChips
                  tags={tags}
                  size="sm"
                  onRemove={handleRemoveTag}
                  onRemoveGroup={handleRemoveTagGroup}
                />
              </div>
            )}

            {/* Hızlı Etiket Önerileri */}
            {(recentTags.length > 0 || topTags.length > 0) && (
              <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                {recentTags.length > 0 && (
                  <div>
                    <div className="flex items-center space-x-1 text-[10px] text-slate-400 mb-1">
                      <Clock className="w-3 h-3 text-cyan-400" />
                      <span>Son Girilenler</span>
                    </div>
                    <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {recentTags.map(tag => {
                        const isSelected = tags.includes(tag);
                        return (
                          <button
                            key={`modal-recent-${tag}`}
                            type="button"
                            onClick={() => isSelected ? handleRemoveTag(tag) : handleAddTag(tag)}
                            className={`shrink-0 px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-all ${
                              isSelected
                                ? 'bg-teal-500/20 text-teal-200 border-teal-500/60'
                                : 'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:text-white'
                            }`}
                          >
                            #{tag} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {topTags.length > 0 && (
                  <div>
                    <div className="flex items-center space-x-1 text-[10px] text-slate-400 mb-1">
                      <TrendingUp className="w-3 h-3 text-amber-400" />
                      <span>En Çok Seçilenler</span>
                    </div>
                    <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {topTags.slice(0, 15).map(tag => {
                        const isSelected = tags.includes(tag);
                        return (
                          <button
                            key={`modal-top-${tag}`}
                            type="button"
                            onClick={() => isSelected ? handleRemoveTag(tag) : handleAddTag(tag)}
                            className={`shrink-0 px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-all ${
                              isSelected
                                ? 'bg-amber-500/20 text-amber-200 border-amber-500/60'
                                : 'bg-slate-800/80 text-slate-300 border-slate-700/80 hover:text-white'
                            }`}
                          >
                            #{tag} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-800 bg-slate-900/95 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            İptal
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Kaydet</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
