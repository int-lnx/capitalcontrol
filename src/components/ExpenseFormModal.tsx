import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Tag as TagIcon, Check, Calendar, CreditCard, ShieldAlert, Sparkles, Edit3, Repeat, Clock, TrendingUp, Trash2, Scissors, Layers, Target, StickyNote } from 'lucide-react';
import { useExpenses } from '../context/ExpenseContext';
import type { PaymentType, RecurrenceFrequency, NecessityLevel, Expense } from '../types';
import { getTodayString, formatCurrency, evaluateFormula, isFormulaExpression } from '../utils/formatters';
import { withParentTags } from '../utils/tagHierarchy';
import { TagChips } from './TagChips';
import { SplitItemModal, type SplitItemData } from './SplitItemModal';

interface ExpenseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate?: string;
}

export type SplitItem = SplitItemData;

const NECESSITY_OPTIONS: { id: NecessityLevel; label: string; desc: string; color: string }[] = [
  { id: 'Fizyolojik', label: 'Fizyolojik', desc: 'Mutfak, gıda, su, sağlık', color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/40' },
  { id: 'Temel', label: 'Temel', desc: 'Kira, fatura, ulaşım', color: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/40' },
  { id: 'Makul', label: 'Makul', desc: 'Sinema, kitap, sosyal hayat', color: 'from-indigo-500/20 to-purple-500/20 text-indigo-300 border-indigo-500/40' },
  { id: 'Kaçınılabilir', label: 'Kaçınılabilir', desc: 'Ertelenemez olmayan harcamalar', color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/40' },
  { id: 'İsraf', label: 'İsraf', desc: 'Kaçınılması gereken lüks/tüketim', color: 'from-rose-500/20 to-red-500/20 text-rose-400 border-rose-500/40' },
  { id: 'Tanımsız', label: 'Tanımsız', desc: 'Belirtilmemiş / nötr', color: 'from-slate-700/20 to-slate-800/20 text-slate-400 border-slate-700' },
];

const SPLIT_ROW_NECESSITY_STYLES: Record<NecessityLevel, { container: string; title: string; amount: string }> = {
  Fizyolojik: {
    container: 'bg-emerald-950/35 border-emerald-500/50 hover:border-emerald-400',
    title: 'text-emerald-200',
    amount: 'text-emerald-300',
  },
  Temel: {
    container: 'bg-blue-950/35 border-blue-500/50 hover:border-blue-400',
    title: 'text-blue-200',
    amount: 'text-blue-300',
  },
  Makul: {
    container: 'bg-purple-950/35 border-purple-500/50 hover:border-purple-400',
    title: 'text-purple-200',
    amount: 'text-purple-300',
  },
  Kaçınılabilir: {
    container: 'bg-amber-950/35 border-amber-500/50 hover:border-amber-400',
    title: 'text-amber-200',
    amount: 'text-amber-300',
  },
  İsraf: {
    container: 'bg-rose-950/40 border-rose-500/60 hover:border-rose-400',
    title: 'text-rose-200',
    amount: 'text-rose-300',
  },
  Tanımsız: {
    container: 'bg-slate-900/70 border-slate-700/80 hover:border-slate-600',
    title: 'text-slate-200',
    amount: 'text-white',
  },
};

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({ isOpen, onClose, initialDate }) => {
  const {
    expenses,
    accounts,
    limits,
    addExpense,
    addExpensesBatch,
    updateExpense,
    updateRecurringSeriesFuture,
    updateSplitBatch,
    deleteExpense,
    deleteSplitBatch,
    editingExpense,
    setEditingExpense,
    tagParents
  } = useExpenses();

  const isEditing = Boolean(editingExpense);

  // Form states
  const [amount, setAmount] = useState<string>('');
  const [idealAmountInput, setIdealAmountInput] = useState<string>('');
  const [isIdealModalOpen, setIsIdealModalOpen] = useState<boolean>(false);
  const [date, setDate] = useState<string>(getTodayString());
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subcategoryId, setSubcategoryId] = useState<string>('');
  const [paymentType, setPaymentType] = useState<PaymentType>('pesin');
  
  // Taksit & Tekrar states
  const [installmentCount, setInstallmentCount] = useState<number>(3);
  const [installmentCountInput, setInstallmentCountInput] = useState<string>('3');
  const [isAmountTotal, setIsAmountTotal] = useState<boolean>(true); // true = toplam tutar girdim, false = taksit başı tutar girdim
  const [startInstallmentNumberInput, setStartInstallmentNumberInput] = useState<string>('1');
  const [startRecurrenceNumberInput, setStartRecurrenceNumberInput] = useState<string>('1');
  const [remainingRecurrenceCountInput, setRemainingRecurrenceCountInput] = useState<string>('');
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>('aylik');
  const [recurrenceCount, setRecurrenceCount] = useState<number>(12);
  const [recurrenceCountInput, setRecurrenceCountInput] = useState<string>('12');
  const [isUnlimitedRecurrence, setIsUnlimitedRecurrence] = useState<boolean>(false);
  const [askApproval, setAskApproval] = useState<boolean>(true); // Günü geldiğinde önce onay istensin mi

  const [necessity, setNecessity] = useState<NecessityLevel>('Tanımsız');
  const [accountId, setAccountId] = useState<string>('');
  const [limitId, setLimitId] = useState<string>('');

  // Tags input
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');

  // --- AYRIM / BÖLME (SPLIT) STATES ---
  const [isSplitMode, setIsSplitMode] = useState<boolean>(false);
  const [splits, setSplits] = useState<SplitItemData[]>([]);
  const [editingSplitId, setEditingSplitId] = useState<string | null>(null);
  const [newlyCreatedSplitId, setNewlyCreatedSplitId] = useState<string | null>(null);
  const [activeSplitActionId, setActiveSplitActionId] = useState<string | null>(null);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState<boolean>(false);

  // Long-press refs for split rows
  const splitLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSplitLongPressTriggeredRef = useRef<boolean>(false);

  // Input refs & focused amount target for dynamic keyboard-accessory operator bar
  const amountInputRef = useRef<HTMLInputElement>(null);
  const splitInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [focusedAmountTarget, setFocusedAmountTarget] = useState<
    { type: 'main' } | { type: 'split'; splitId: string } | null
  >(null);

  const insertOperator = (
    inputRef: React.RefObject<HTMLInputElement | null>,
    currentVal: string,
    onChangeFn: (val: string) => void,
    op: string
  ) => {
    const el = inputRef.current;
    if (el) {
      const start = el.selectionStart ?? currentVal.length;
      const end = el.selectionEnd ?? currentVal.length;
      const nextVal = currentVal.slice(0, start) + op + currentVal.slice(end);
      onChangeFn(nextVal);
      setTimeout(() => {
        el.focus();
        const nextPos = start + op.length;
        el.setSelectionRange(nextPos, nextPos);
      }, 0);
    } else {
      onChangeFn(currentVal + op);
    }
  };

  // Note: category UI removed; tags are used for classification

  // Pre-fill fields when editingExpense changes
  useEffect(() => {
    if (editingExpense) {
      // Check if this editing expense belongs to a split batch
      if (editingExpense.splitBatchId) {
        const batchItems = expenses.filter(e => e.splitBatchId === editingExpense.splitBatchId);
        if (batchItems.length > 0) {
          // Sort batch items consistently: first by installment number or creation order, or by id
          const sortedBatch = [...batchItems].sort((a, b) => (a.installmentNumber || 0) - (b.installmentNumber || 0) || a.id.localeCompare(b.id));
          
          // Original total is either stored or sum of amounts
          const origTotal = editingExpense.splitOriginalTotal || sortedBatch.reduce((sum, item) => sum + (item.totalAmount || item.amount), 0);
          
          const reconstructedSplits: SplitItemData[] = sortedBatch.map((item, idx) => {
            const amt = item.totalAmount || item.amount;
            const isLast = idx === sortedBatch.length - 1;
            return {
              id: `split-${idx + 1}-${item.id}`,
              name: item.title || (isLast ? 'Kalan' : `${idx + 1}. Ayrım`),
              amount: amt,
              amountInput: String(amt),
              idealAmount: item.idealAmount,
              categoryId: item.categoryId || '',
              subcategoryId: item.subcategoryId || '',
              necessity: item.necessity || 'Tanımsız',
              limitId: item.limitId || '',
              tags: [...(item.tags || [])],
              title: item.title || (isLast ? 'Kalan' : `${idx + 1}. Ayrım`),
            };
          });

          const targetIndex = sortedBatch.findIndex(e => e.id === editingExpense.id);
          const activeIdx = targetIndex >= 0 ? targetIndex : 0;
          const currentItem = sortedBatch[activeIdx];

          setAmount(String(origTotal));
          setDate(currentItem.date || getTodayString());
          setTitle(currentItem.title || '');
          setDescription(currentItem.description || '');
          setCategoryId(currentItem.categoryId || '');
          setSubcategoryId(currentItem.subcategoryId || '');
          setPaymentType(currentItem.paymentType || 'pesin');
          const count = currentItem.installmentCount || 3;
          setInstallmentCount(count);
          setInstallmentCountInput(String(count));
          setIsAmountTotal(true);
          setAskApproval(currentItem.askApproval !== false);
          setNecessity(currentItem.necessity || 'Tanımsız');
          setAccountId(currentItem.accountId || '');
          setLimitId(currentItem.limitId || '');
          setTags(currentItem.tags || []);

          setSplits(reconstructedSplits);
          setIsSplitMode(true);
          setEditingSplitId(null);
          setNewlyCreatedSplitId(null);
          return;
        }
      }

      // Standard single expense editing
      setAmount(String(editingExpense.amount));
      setIdealAmountInput(editingExpense.idealAmount !== undefined ? String(editingExpense.idealAmount) : '');
      setDate(editingExpense.date);
      setTitle(editingExpense.title || '');
      setDescription(editingExpense.description || '');
      setCategoryId(editingExpense.categoryId || '');
      setSubcategoryId(editingExpense.subcategoryId || '');
      setNecessity(editingExpense.necessity || 'Tanımsız');
      setAccountId(editingExpense.accountId || '');
      setLimitId(editingExpense.limitId || '');
      setTags(editingExpense.tags || []);
      // Ensure correct paymentType even if not explicitly stored
      const inferredPaymentType: PaymentType = editingExpense.paymentType 
        || (editingExpense.isOpportunity ? 'firsat' : editingExpense.isTheoretical ? 'teorik' : editingExpense.recurrenceBatchId ? 'tekrarlayan' : editingExpense.parentExpenseId ? 'taksitli' : 'pesin');
      setPaymentType(inferredPaymentType);
      const instCount = editingExpense.installmentCount || 3;
      setInstallmentCount(instCount);
      setInstallmentCountInput(String(instCount));
      setIsAmountTotal(true);
      setRecurrenceFrequency(editingExpense.recurrenceFrequency || 'aylik');
      const recCount = editingExpense.recurrenceCount || 12;
      setRecurrenceCount(recCount);
      setRecurrenceCountInput(String(recCount));
      setIsUnlimitedRecurrence(Boolean(editingExpense.isUnlimitedRecurrence));
      setAskApproval(editingExpense.askApproval !== false);
      // Check if editing a recurring series to compute remaining count
      if ((inferredPaymentType === 'tekrarlayan' || inferredPaymentType === 'teorik' || editingExpense.recurrenceBatchId) && editingExpense.recurrenceBatchId) {
        const remainingBatch = expenses.filter(
          e => e.recurrenceBatchId === editingExpense.recurrenceBatchId && e.date >= editingExpense.date
        );
        const remCount = remainingBatch.length > 0 ? remainingBatch.length : 1;
        setRemainingRecurrenceCountInput(String(remCount));
      } else {
        setRemainingRecurrenceCountInput('');
      }

      setStartInstallmentNumberInput(String(editingExpense.installmentNumber || 1));
      setStartRecurrenceNumberInput(String(editingExpense.installmentNumber || 1));
      setIsSplitMode(false);
      setSplits([]);
      setEditingSplitId(null);
      setNewlyCreatedSplitId(null);
    } else {
      setAmount('');
      setIdealAmountInput('');
      setIsIdealModalOpen(false);
      setDate(initialDate || getTodayString());
      setTitle('');
      setDescription('');
      setCategoryId('');
      setSubcategoryId('');
      setPaymentType('pesin');
      setInstallmentCount(3);
      setInstallmentCountInput('3');
      setIsAmountTotal(true);
      setStartInstallmentNumberInput('1');
      setStartRecurrenceNumberInput('1');
      setRemainingRecurrenceCountInput('');
      setRecurrenceFrequency('aylik');
      setRecurrenceCount(12);
      setRecurrenceCountInput('12');
      setIsUnlimitedRecurrence(false);
      setAskApproval(true);
      setNecessity('Tanımsız');
      setAccountId('');
      setLimitId('');
      setTags([]);
      setIsSplitMode(false);
      setSplits([]);
      setEditingSplitId(null);
      setNewlyCreatedSplitId(null);
    }
  }, [editingExpense, isOpen, expenses, initialDate]);

  const handleAddTag = (tagToAdd: string) => {
    const formatted = tagToAdd.trim().toLowerCase().replace(/^#/, '');
    if (formatted && !tags.includes(formatted)) {
      // Gerçek bir etiket eklendiğinde varsayılan 'etiketsiz' etiketini otomatik kaldır
      const baseTags = formatted !== 'etiketsiz' ? tags.filter(t => t !== 'etiketsiz') : tags;
      // Bağlı etiket: Eğer girilen etiket bir üst etikete bağlıysa, üst etiketi de otomatik dahil et
      const nextTags = withParentTags([...baseTags, formatted], tagParents);
      setTags(nextTags);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const nextTags = tags.filter(t => t !== tagToRemove);
    setTags(nextTags);
  };

  const handleRemoveTagGroup = (parent: string, children: string[]) => {
    const toRemove = new Set([parent, ...children]);
    const nextTags = tags.filter(t => !toRemove.has(t));
    setTags(nextTags);
  };

  // 1. Son girilen etiketler (tarih/oluşturulma sırasına göre en son kullanılan benzersiz 15 etiket)
  const recentTags = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) return [];
    const sorted = [...expenses].sort((a, b) => {
      const dateA = (a.date || '') + (a.createdAt || '');
      const dateB = (b.date || '') + (b.createdAt || '');
      return dateB.localeCompare(dateA);
    });
    const seen = new Set<string>();
    const result: string[] = [];
    for (const exp of sorted) {
      if (exp && exp.tags && Array.isArray(exp.tags)) {
        for (const t of exp.tags) {
          if (typeof t === 'string') {
            const clean = t.trim().toLowerCase();
            if (clean && !seen.has(clean)) {
              seen.add(clean);
              result.push(clean);
              if (result.length >= 15) break;
            }
          }
        }
      }
      if (result.length >= 15) break;
    }
    return result;
  }, [expenses]);

  // 2. En çok seçilen / kullanılan etiketler (kullanım frekansına göre tüm etiketler - sınırsız)
  const topTags = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) return [];
    const counts: Record<string, number> = {};
    for (const exp of expenses) {
      if (exp && exp.tags && Array.isArray(exp.tags)) {
        for (const t of exp.tags) {
          if (typeof t === 'string') {
            const clean = t.trim().toLowerCase();
            if (clean) {
              counts[clean] = (counts[clean] || 0) + 1;
            }
          }
        }
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);
  }, [expenses]);

  // Tüm benzersiz etiketler havuzu
  const allKnownTags = useMemo(() => {
    if (!expenses || !Array.isArray(expenses)) return [];
    const set = new Set<string>();
    for (const exp of expenses) {
      if (exp && exp.tags && Array.isArray(exp.tags)) {
        for (const t of exp.tags) {
          if (typeof t === 'string') {
            const clean = t.trim().toLowerCase();
            if (clean) set.add(clean);
          }
        }
      }
    }
    return Array.from(set);
  }, [expenses]);

  // 3. Birlikte Sık Kullanılan Etiketler (Co-occurrence / En alakalı 15 etiket)
  // Seçili etiketlerle geçmişte aynı harcamada en çok beraber yer alan etiketleri tespit eder
  const coOccurrenceTags = useMemo(() => {
    if (!expenses || !Array.isArray(expenses) || tags.length === 0) return [];

    const selectedSet = new Set(tags.map(t => t.toLowerCase().trim()));
    const scoreMap: Record<string, number> = {};

    for (const exp of expenses) {
      if (exp && exp.tags && Array.isArray(exp.tags) && exp.tags.length > 1) {
        const expTags = exp.tags.map(t => (typeof t === 'string' ? t.trim().toLowerCase() : '')).filter(Boolean);
        // Bu harcamada seçili etiketlerimizden en az biri var mı?
        const intersection = expTags.filter(t => selectedSet.has(t));
        if (intersection.length > 0) {
          // Bu harcamadaki diğer etiketlere puan ekle (daha çok seçili etiket barındıran harcamalar daha güçlü bağ oluşturur)
          const weight = intersection.length;
          for (const t of expTags) {
            if (!selectedSet.has(t)) {
              scoreMap[t] = (scoreMap[t] || 0) + weight;
            }
          }
        }
      }
    }

    // En çok birlikte kullanılan ilk 15 etiketi sırala
    return Object.entries(scoreMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([t]) => t);
  }, [expenses, tags]);

  // 4. Yazarken anlık eşleşen etiket önerileri (benzer etiketler)
  const matchingSuggestions = useMemo(() => {
    const query = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!query) return [];
    return allKnownTags
      .filter(t => t.includes(query) && !tags.includes(t))
      .slice(0, 8);
  }, [tagInput, allKnownTags, tags]);

  const evaluatedAmount = evaluateFormula(amount);
  const rawNumber = !isNaN(evaluatedAmount) ? evaluatedAmount : 0;
  // If user entered total amount, calculate installment amount; if entered installment, calculate total
  const calculatedTotal = paymentType === 'taksitli' && !isAmountTotal
    ? rawNumber * (installmentCount || 1)
    : rawNumber;
  const calculatedInstallment = paymentType === 'taksitli' && (installmentCount || 1) > 0
    ? (isAmountTotal ? calculatedTotal / installmentCount : rawNumber)
    : rawNumber;

  // Dynamic recalculation when total amount changes in split mode
  const handleAmountChange = (newAmountStr: string) => {
    setAmount(newAmountStr);
    const newTotal = evaluateFormula(newAmountStr);

    if (isSplitMode && splits.length > 0) {
      if (isNaN(newTotal) || newTotal <= 0) return;

      // Sum of fixed splits (all except the last one / Kalan)
      const fixedSplitsSum = splits
        .slice(0, -1)
        .reduce((sum, item) => sum + item.amount, 0);

      // If new total is less than the sum of other splits, Kalan becomes 0 and warning is shown
      if (newTotal <= fixedSplitsSum) {
        setSplits(prev => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          next[lastIdx] = {
            ...next[lastIdx],
            amount: 0,
            amountInput: '0',
          };
          return next;
        });
        return;
      }

      // Automatically recalculate Kalan (last row) amount
      const newRemaining = Math.round((newTotal - fixedSplitsSum) * 100) / 100;
      setSplits(prev => {
        const next = [...prev];
        const lastIdx = next.length - 1;
        next[lastIdx] = {
          ...next[lastIdx],
          amount: newRemaining,
          amountInput: String(newRemaining),
        };
        return next;
      });
    }
  };

  const resolveAmountFormula = () => {
    if (isFormulaExpression(amount)) {
      const val = evaluateFormula(amount);
      if (!isNaN(val) && val > 0) {
        handleAmountChange(String(val));
      }
    }
  };

  // Start split mode immediately with 2 rows: 1. Ayrım (empty amount) + Kalan (full amount)
  const handleStartSplitMode = () => {
    resolveAmountFormula();
    if (isNaN(rawNumber) || rawNumber <= 0) {
      alert('Lütfen önce bölmek istediğiniz toplam harcama tutarını giriniz.');
      return;
    }

    const now = Date.now();
    const firstRowId = `split-1-${now}`;
    const kalanRowId = `split-kalan-${now}`;

    const firstRow: SplitItemData = {
      id: firstRowId,
      name: '1. Ayrım',
      title: '',
      amount: 0,
      amountInput: '',
      categoryId,
      subcategoryId,
      necessity,
      limitId,
      tags: [...tags],
    };

    const kalanRow: SplitItemData = {
      id: kalanRowId,
      name: title.trim() || 'Kalan',
      title: title.trim() || 'Kalan',
      amount: rawNumber,
      amountInput: String(rawNumber),
      categoryId,
      subcategoryId,
      necessity,
      limitId,
      tags: [...tags],
    };

    setSplits([firstRow, kalanRow]);
    setIsSplitMode(true);
    setEditingSplitId(null);
    setNewlyCreatedSplitId(firstRowId);
  };

  // Add a new split row from the passive "+ Yeni ayrım ekle" row (deducts from Kalan)
  const handleAddSplitFromPassive = () => {
    const kalanIdx = splits.length - 1;
    const kalanRow = splits[kalanIdx];
    if (!kalanRow) return;

    const newId = `split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newRow: SplitItemData = {
      id: newId,
      name: `${splits.length}. Ayrım`,
      title: '',
      amount: 0,
      amountInput: '',
      categoryId: kalanRow.categoryId,
      subcategoryId: kalanRow.subcategoryId,
      necessity: kalanRow.necessity,
      limitId: kalanRow.limitId,
      tags: [...kalanRow.tags],
    };

    setSplits(prev => {
      const next = [...prev];
      // Insert right before Kalan so Kalan stays as the last active row
      next.splice(kalanIdx, 0, newRow);
      return next;
    });

    setNewlyCreatedSplitId(newId);
  };

  // Change a split row's amount inline
  const handleRowAmountChange = (rowIndex: number, valStr: string) => {
    const parsed = evaluateFormula(valStr);
    const newVal = isNaN(parsed) ? 0 : Math.max(0, parsed);
    const isKalanRow = rowIndex === splits.length - 1;

    setSplits(prev => {
      const next = prev.map(item => ({ ...item }));
      const target = next[rowIndex];
      if (!target) return prev;

      if (isKalanRow) {
        // Editing Kalan directly updates the Main Total
        target.amount = newVal;
        target.amountInput = valStr;
        const otherSum = next.slice(0, -1).reduce((s, item) => s + item.amount, 0);
        const newTotal = Math.round((otherSum + newVal) * 100) / 100;
        setAmount(String(newTotal));
        return next;
      }

      // Non-Kalan row: check if it deducts from a specific parent row
      if (target.deductFromId) {
        const sourceIdx = next.findIndex(item => item.id === target.deductFromId);
        if (sourceIdx !== -1 && sourceIdx !== rowIndex) {
          const oldVal = target.amount;
          const delta = newVal - oldVal;
          const updatedSourceAmt = Math.max(0, Math.round((next[sourceIdx].amount - delta) * 100) / 100);
          next[sourceIdx].amount = updatedSourceAmt;
          next[sourceIdx].amountInput = String(updatedSourceAmt);
          target.amount = newVal;
          target.amountInput = valStr;
          return next;
        }
      }

      // Standard non-Kalan row: deducts from Kalan (last row)
      target.amount = newVal;
      target.amountInput = valStr;
      const nonKalanSum = next.slice(0, -1).reduce((s, item) => s + item.amount, 0);
      const newKalan = Math.max(0, Math.round((rawNumber - nonKalanSum) * 100) / 100);
      const lastIdx = next.length - 1;
      next[lastIdx].amount = newKalan;
      next[lastIdx].amountInput = String(newKalan);
      return next;
    });
  };

  const handleRowAmountBlur = (rowIndex: number) => {
    const row = splits[rowIndex];
    if (!row) return;
    if (isFormulaExpression(row.amountInput)) {
      const val = evaluateFormula(row.amountInput);
      if (!isNaN(val) && val >= 0) {
        handleRowAmountChange(rowIndex, String(val));
      }
    }
  };

  const handleDeleteSplitRow = (rowIndex: number) => {
    if (splits.length <= 2) {
      handleCancelSplitMode();
      return;
    }

    setSplits(prev => {
      const next = prev.map(item => ({ ...item }));
      const removed = next[rowIndex];
      if (!removed) return prev;
      next.splice(rowIndex, 1);

      // Return removed amount to its deductFromId row or to Kalan (last row)
      if (removed.deductFromId) {
        const sourceIdx = next.findIndex(item => item.id === removed.deductFromId);
        if (sourceIdx !== -1) {
          const restored = Math.round((next[sourceIdx].amount + removed.amount) * 100) / 100;
          next[sourceIdx].amount = restored;
          next[sourceIdx].amountInput = String(restored);
          return next;
        }
      }

      const lastIdx = next.length - 1;
      if (lastIdx >= 0) {
        const restored = Math.round((next[lastIdx].amount + removed.amount) * 100) / 100;
        next[lastIdx].amount = restored;
        next[lastIdx].amountInput = String(restored);
      }
      return next;
    });
  };

  const handleSaveSplitItem = (splitId: string, updated: Partial<SplitItemData>) => {
    setSplits(prev =>
      prev.map(item => (item.id === splitId ? { ...item, ...updated } : item))
    );
  };

  const handleCancelSplitMode = () => {
    if (confirm('Ayrımı iptal edip harcamayı tek parça haline getirmek istiyor musunuz?')) {
      setIsSplitMode(false);
      setSplits([]);
      setEditingSplitId(null);
      setNewlyCreatedSplitId(null);
    }
  };

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
  };

  const handleNecessityChange = (nec: NecessityLevel) => {
    setNecessity(nec);
  };

  const handleLimitChange = (limId: string) => {
    setLimitId(limId);
  };

  if (!isOpen) return null;

  const handleSplitPointerDown = (splitId: string) => {
    isSplitLongPressTriggeredRef.current = false;
    splitLongPressTimerRef.current = setTimeout(() => {
      isSplitLongPressTriggeredRef.current = true;
      setActiveSplitActionId(prev => (prev === splitId ? null : splitId));
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(35); } catch (_) {}
      }
    }, 450);
  };

  const handleSplitPointerUpOrLeave = () => {
    if (splitLongPressTimerRef.current) {
      clearTimeout(splitLongPressTimerRef.current);
      splitLongPressTimerRef.current = null;
    }
  };

  const handleClose = () => {
    setEditingExpense(null);
    setIsSplitMode(false);
    setSplits([]);
    setEditingSplitId(null);
    setNewlyCreatedSplitId(null);
    setActiveSplitActionId(null);
    setIsNoteModalOpen(false);
    setIsIdealModalOpen(false);
    onClose();
  };

  const ensureDefaultTags = (tagList: string[]): string[] => {
    const cleaned = tagList.map(t => t.trim().toLowerCase()).filter(Boolean);
    const nonDefault = cleaned.filter(t => t !== 'etiketsiz');
    return nonDefault.length > 0 ? nonDefault : ['etiketsiz'];
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isNaN(rawNumber) || rawNumber <= 0) {
      alert('Lütfen geçerli bir miktar giriniz.');
      return;
    }

    if (!date) {
      alert('Lütfen bir tarih seçiniz.');
      return;
    }

    // 1. IS SPLIT MODE: Create or update batch of expenses linked together
    if (isSplitMode && splits.length > 0) {
      const finalSplits = splits.map((s, idx) => {
        const isLast = idx === splits.length - 1;
        return {
          ...s,
          title: s.title.trim() || (isLast ? (title.trim() || 'Kalan') : `${idx + 1}. Ayrım`),
        };
      });

      // VALIDATION: Total amount check
      const splitsSum = finalSplits.reduce((sum, s) => sum + s.amount, 0);
      if (Math.abs(splitsSum - rawNumber) > 0.05) {
        alert(
          `HATA: Ayrımlar toplamı (${formatCurrency(splitsSum)}), girilen ana tutara (${formatCurrency(rawNumber)}) eşit olmalıdır!\n\n` +
          `Lütfen tutarları kontrol ediniz.`
        );
        return;
      }

      // Check for zero or negative split amounts
      const hasInvalidAmount = finalSplits.some(s => s.amount <= 0);
      if (hasInvalidAmount) {
        alert('HATA: Ayrılan miktarlar 0 TL veya negatif olamaz! Lütfen toplam tutarı ve ayrımları kontrol ediniz.');
        return;
      }

      const splitBatchId = (isEditing && editingExpense?.splitBatchId) 
        ? editingExpense.splitBatchId 
        : ('split-' + Date.now());

      const isInstallment = paymentType === 'taksitli' && (installmentCount || 1) > 1;

      const batchToSave: Omit<Expense, 'id' | 'createdAt'>[] = finalSplits.map((sp, idx) => {
        // If installment, calculate each split's per-installment amount proportionally
        const splitInstallmentAmt = isInstallment
          ? Math.round((sp.amount / installmentCount) * 100) / 100
          : sp.amount;

        return {
          amount: isInstallment ? splitInstallmentAmt : sp.amount,
          idealAmount: paymentType === 'firsat' ? undefined : sp.idealAmount,
          totalAmount: isInstallment ? sp.amount : undefined,
          date,
          title: sp.title || (title ? `${title} (${idx + 1}. Ayrım)` : `${idx + 1}. Ayrım (${rawNumber} TL)`),
          description: description.trim() || undefined,
          categoryId: sp.categoryId || undefined,
          subcategoryId: sp.subcategoryId || undefined,
          tags: ensureDefaultTags(sp.tags),
          paymentType,
          installmentCount: isInstallment ? installmentCount : undefined,
          askApproval: isInstallment ? askApproval : undefined,
          necessity: sp.necessity,
          accountId: accountId || undefined,
          limitId: sp.limitId || undefined,
          splitBatchId,
          splitOriginalTotal: rawNumber,
          splitTitle: sp.title || `${idx + 1}. Ayrım (${rawNumber} TL)`,
        };
      });

      if (isEditing && editingExpense?.splitBatchId) {
        updateSplitBatch(editingExpense.splitBatchId, batchToSave);
      } else {
        addExpensesBatch(batchToSave);
      }

      handleClose();
      return;
    }

    // 2. STANDARD SINGLE EXPENSE
    const parsedIdeal = idealAmountInput.trim() ? evaluateFormula(idealAmountInput) : NaN;
    const validIdealAmount =
      paymentType !== 'firsat' && !isNaN(parsedIdeal) && parsedIdeal >= 0 && parsedIdeal < rawNumber
        ? parsedIdeal
        : undefined;

    if (isEditing && editingExpense) {
      // Tekrarlayan veya teorik seri düzenleniyorsa:
      if ((editingExpense.paymentType === 'tekrarlayan' || editingExpense.paymentType === 'teorik' || editingExpense.recurrenceBatchId) && editingExpense.recurrenceBatchId) {
        const remainingCount = parseInt(remainingRecurrenceCountInput, 10);
        const parsedStartRecurrence = parseInt(startRecurrenceNumberInput, 10);
        updateRecurringSeriesFuture(
          editingExpense.id,
          {
            amount: rawNumber,
            idealAmount: validIdealAmount,
            date,
            title: title.trim() || undefined,
            description: description.trim() || undefined,
            categoryId: categoryId || undefined,
            subcategoryId: subcategoryId || undefined,
            tags: ensureDefaultTags(tags),
            necessity,
            accountId: accountId || undefined,
            limitId: limitId || undefined,
            paymentType,
            isUnlimitedRecurrence,
            isTheoretical: paymentType === 'teorik',
            recurrenceFrequency,
            askApproval: paymentType === 'teorik' ? false : askApproval,
          },
          !isUnlimitedRecurrence && !isNaN(remainingCount) && remainingCount > 0 ? remainingCount : undefined,
          !isNaN(parsedStartRecurrence) && parsedStartRecurrence > 0 ? parsedStartRecurrence : undefined
        );
      } else {
        // Update existing expense (bireysel harcama güncellemesi: geçmiş ve diğer kayıtları bozmaz)
        updateExpense(editingExpense.id, {
          amount: rawNumber,
          idealAmount: validIdealAmount,
          date,
          title: title.trim() || undefined,
          description: description.trim() || undefined,
          categoryId: categoryId || undefined,
          subcategoryId: subcategoryId || undefined,
          tags: ensureDefaultTags(tags),
          necessity,
          accountId: accountId || undefined,
          limitId: limitId || undefined,
          paymentType,
          isTheoretical: paymentType === 'teorik',
          isOpportunity: paymentType === 'firsat',
          askApproval: (paymentType === 'taksitli' || paymentType === 'tekrarlayan') ? askApproval : undefined,
        });
      }
    } else {
      // Add new expense
      const parsedStartInstallment = parseInt(startInstallmentNumberInput, 10);
      const parsedStartRecurrence = parseInt(startRecurrenceNumberInput, 10);

      addExpense({
        amount: paymentType === 'taksitli' ? calculatedInstallment : rawNumber,
        idealAmount: validIdealAmount,
        totalAmount: paymentType === 'taksitli' ? calculatedTotal : undefined,
        date,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        categoryId: categoryId || undefined,
        subcategoryId: subcategoryId || undefined,
        tags: ensureDefaultTags(tags),
        paymentType,
        isTheoretical: paymentType === 'teorik',
        isOpportunity: paymentType === 'firsat',
        installmentCount: paymentType === 'taksitli' ? installmentCount : undefined,
        startInstallmentNumber: (paymentType === 'taksitli' && !isAmountTotal && !isNaN(parsedStartInstallment) && parsedStartInstallment > 0)
          ? parsedStartInstallment
          : undefined,
        recurrenceFrequency: (paymentType === 'tekrarlayan' || paymentType === 'teorik') ? recurrenceFrequency : undefined,
        recurrenceCount: (paymentType === 'tekrarlayan' || paymentType === 'teorik') ? (isUnlimitedRecurrence ? undefined : recurrenceCount) : undefined,
        isUnlimitedRecurrence: (paymentType === 'tekrarlayan' || paymentType === 'teorik') ? isUnlimitedRecurrence : undefined,
        startRecurrenceNumber: ((paymentType === 'tekrarlayan' || paymentType === 'teorik') && !isNaN(parsedStartRecurrence) && parsedStartRecurrence > 0)
          ? parsedStartRecurrence
          : undefined,
        askApproval: (paymentType === 'teorik' || paymentType === 'firsat') ? false : ((paymentType === 'taksitli' || paymentType === 'tekrarlayan') ? askApproval : undefined),
        necessity,
        accountId: accountId || undefined,
        limitId: limitId || undefined,
      });
    }

    handleClose();
  };

  const handleDeleteExpense = () => {
    if (!editingExpense) return;
    if (editingExpense.splitBatchId) {
      if (confirm('Bu bölünmüş bir harcama. Bu işleme ait tüm ayrımları silmek istediğinize emin misiniz?')) {
        deleteSplitBatch(editingExpense.splitBatchId);
        handleClose();
      }
      return;
    }
    if (confirm('Bu harcama kaydını kalıcı olarak silmek istediğinize emin misiniz?')) {
      deleteExpense(editingExpense.id);
      handleClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md overflow-hidden">
      <div className="relative w-full max-w-lg glass-panel rounded-2xl border border-slate-700/80 shadow-2xl bg-slate-900 text-slate-100 flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden">
        
        {/* Header */}
        <div className="shrink-0 p-4 sm:p-5 pb-3 border-b border-slate-800 bg-slate-900/95 flex items-center justify-between z-10">
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-teal-500/10 text-teal-400">
              {isEditing ? <Edit3 className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                {isEditing ? 'Harcamayı Düzenle' : 'Yeni Harcama Ekle'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing ? 'Harcama detaylarını güncelleyin' : 'Geçmiş, bugünkü veya taksitli masrafınızı kaydedin'}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          
          {/* Payment Type / Seri Ayarları */}
          {(!isEditing || paymentType === 'tekrarlayan' || paymentType === 'teorik' || paymentType === 'taksitli' || paymentType === 'firsat' || Boolean(editingExpense?.recurrenceBatchId)) && (
            <div className="p-2.5 bg-slate-800/40 rounded-xl border border-slate-800">
              {!isEditing ? (
                <>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Ödeme Türü</label>
                  <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentType('pesin')}
                      className={`flex items-center justify-center space-x-1 py-1.5 px-1 sm:px-2 rounded-lg text-xs font-semibold transition-all ${
                        paymentType === 'pesin'
                          ? 'bg-teal-500 text-slate-950 shadow-md'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Check className={`w-3 h-3 ${paymentType === 'pesin' ? 'block' : 'hidden'}`} />
                      <span>Peşin</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentType('taksitli')}
                      className={`flex items-center justify-center space-x-1 py-1.5 px-1 sm:px-2 rounded-lg text-xs font-semibold transition-all ${
                        paymentType === 'taksitli'
                          ? 'bg-amber-500 text-slate-950 shadow-md'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Check className={`w-3 h-3 ${paymentType === 'taksitli' ? 'block' : 'hidden'}`} />
                      <span>Taksitli</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentType('tekrarlayan')}
                      className={`flex items-center justify-center space-x-1 py-1.5 px-1 sm:px-2 rounded-lg text-xs font-semibold transition-all ${
                        paymentType === 'tekrarlayan'
                          ? 'bg-indigo-500 text-slate-950 shadow-md'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Repeat className="w-3 h-3" />
                      <span>Tekrarlı</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentType('teorik')}
                      className={`flex items-center justify-center space-x-1 py-1.5 px-1 sm:px-2 rounded-lg text-xs font-semibold transition-all ${
                        paymentType === 'teorik'
                          ? 'bg-purple-500 text-white shadow-md'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                      title="Varsayımsal / Gelecek Planlama Harcaması"
                    >
                      <Sparkles className="w-3 h-3 text-purple-200" />
                      <span>Teorik</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentType('firsat')}
                      className={`flex items-center justify-center space-x-1 py-1.5 px-1 sm:px-2 rounded-lg text-xs font-semibold transition-all ${
                        paymentType === 'firsat'
                          ? 'bg-amber-400 text-slate-950 font-bold shadow-md ring-1 ring-amber-300'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                      title="Kaçan Fırsat / Potansiyel Tasarruf Kaydı"
                    >
                      <Target className="w-3 h-3 text-amber-950" />
                      <span>Fırsat</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700/60">
                  <div className={`flex items-center gap-1.5 text-xs font-bold ${
                    paymentType === 'firsat'
                      ? 'text-amber-300'
                      : paymentType === 'teorik'
                      ? 'text-purple-300'
                      : 'text-indigo-300'
                  }`}>
                    {paymentType === 'firsat' ? <Target className="w-4 h-4 text-amber-400" /> : paymentType === 'teorik' ? <Sparkles className="w-4 h-4 text-purple-400" /> : <Repeat className="w-4 h-4 text-indigo-400" />}
                    <span>{paymentType === 'firsat' ? 'Kaçan Fırsat Kaydı' : paymentType === 'teorik' ? 'Teorik Planlama Serisi Ayarları' : 'Tekrarlayan Harcama Serisi Ayarları'}</span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${
                    paymentType === 'firsat'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : paymentType === 'teorik'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                      : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                  }`}>
                    {paymentType === 'firsat' ? 'Fırsat Kaydı' : 'Gelecek Seriyi Güncelle'}
                  </span>
                </div>
              )}

              {/* Kaçan Fırsat Açıklama Paneli */}
              {paymentType === 'firsat' && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 text-amber-300 font-bold">
                    <Target className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Kaçan Fırsat Bilgilendirmesi</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Daha önce pahalıya aldığınız veya sonradan daha uyguna bulduğunuz ürünler için kaçan tasarruf miktarını kaydetmek için kullanılır.
                  </p>
                  <div className="text-[10px] text-amber-200/90 flex items-center gap-1 font-medium bg-amber-500/20 p-1.5 rounded border border-amber-500/30">
                    <span>💡</span>
                    <span>Bu kayıt hesap bakiyesinden para düşürmez. Tasarruf Analizi sayfasında "Kaçan Fırsatlar" olarak listelenir ve kurtarılabilecek toplam tasarruf tutarına eklenir.</span>
                  </div>
                </div>
              )}

              {/* Taksitli Seçenekleri */}
              {paymentType === 'taksitli' && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-medium">Taksit Sayısı:</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={installmentCountInput}
                        onChange={e => {
                          const rawVal = e.target.value.replace(/[^0-9]/g, '');
                          setInstallmentCountInput(rawVal);
                          if (rawVal === '') {
                            setInstallmentCount(1);
                          } else {
                            const val = parseInt(rawVal, 10);
                            setInstallmentCount(Math.min(val, 60));
                          }
                        }}
                        onBlur={() => {
                          if (!installmentCountInput || parseInt(installmentCountInput, 10) < 2) {
                            setInstallmentCount(2);
                            setInstallmentCountInput('2');
                          } else if (parseInt(installmentCountInput, 10) > 60) {
                            setInstallmentCount(60);
                            setInstallmentCountInput('60');
                          }
                        }}
                        className="w-16 px-2 py-1 bg-slate-800 border border-amber-500/50 text-amber-300 font-bold text-center text-xs rounded-lg outline-none"
                        placeholder="Örn: 3"
                      />
                      <span className="text-[11px] text-amber-400 font-semibold">Taksit</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-amber-500/20">
                    <span className="text-slate-300">Girdiğiniz Tutar Türü:</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsAmountTotal(true)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          isAmountTotal ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        Toplam Tutar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAmountTotal(false)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          !isAmountTotal ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        Her Bir Taksit
                      </button>
                    </div>
                  </div>

                  {/* Sadece "Her Bir Taksit" seçildiğinde Başlangıç Taksit No alanı gösterilir */}
                  {!isAmountTotal && (
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-amber-500/20">
                      <div className="flex flex-col">
                        <span className="text-amber-200 font-medium">Başlangıç Taksit No:</span>
                        <span className="text-[10px] text-slate-400">Örn: 3 girilirse taksitler 3 / {((parseInt(startInstallmentNumberInput, 10) || 1) + installmentCount - 1)} olarak başlar</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={startInstallmentNumberInput}
                          onChange={e => {
                            const rawVal = e.target.value.replace(/[^0-9]/g, '');
                            setStartInstallmentNumberInput(rawVal);
                          }}
                          onBlur={() => {
                            if (!startInstallmentNumberInput || parseInt(startInstallmentNumberInput, 10) < 1) {
                              setStartInstallmentNumberInput('1');
                            }
                          }}
                          className="w-16 px-2 py-1 bg-slate-800 border border-amber-500/50 text-amber-300 font-bold text-center text-xs rounded-lg outline-none"
                          placeholder="1"
                        />
                        <span className="text-[11px] text-amber-400 font-semibold">. Taksit</span>
                      </div>
                    </div>
                  )}

                  {/* Onay İstensin mi Ayarı */}
                  <div className="flex items-center justify-between text-xs pt-1.5 border-t border-amber-500/20">
                    <div className="flex flex-col">
                      <span className="text-amber-200 font-medium">Günü gelince sorulsun mu?</span>
                      <span className="text-[10px] text-slate-400">Vadesi geldiğinde hesaba yansımadan önce onayınızı ister</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={askApproval}
                        onChange={e => setAskApproval(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>

                  {rawNumber > 0 && (
                    <div className="text-[11px] text-amber-300/90 pt-1 flex justify-between bg-slate-900/60 p-2 rounded-md">
                      <span>Toplam: <b>{calculatedTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</b></span>
                      <span>Aylık: <b>{calculatedInstallment.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL</b> ({installmentCount || 1} ay)</span>
                    </div>
                  )}
                </div>
              )}

              {/* Tekrarlı veya Teorik Harcama Seçenekleri */}
              {(paymentType === 'tekrarlayan' || paymentType === 'teorik') && (
                <div className={`mt-2.5 p-2.5 rounded-lg border space-y-2.5 ${
                  paymentType === 'teorik'
                    ? 'bg-purple-500/10 border-purple-500/30'
                    : 'bg-indigo-500/10 border-indigo-500/20'
                }`}>
                  {paymentType === 'teorik' && (
                    <div className="p-2 rounded bg-purple-950/40 border border-purple-500/30 text-[11px] text-purple-200 flex items-start gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block text-purple-300">Teorik (Varsayımsal) Harcama:</strong>
                        Gelecek planlamalarında (mutfak, tahmini faturalar vb.) bütçeyi öngörmek için kullanılır. Vadesi geldiğinde hesap bakiyesinden düşmez ve ilgili ayı geçince kendiliğinden kaybolur.
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className={paymentType === 'teorik' ? 'text-purple-300 font-medium' : 'text-indigo-300 font-medium'}>
                      Tekrar Periyodu:
                    </span>
                    <select
                      value={recurrenceFrequency}
                      onChange={e => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                      className={`bg-slate-800 text-xs rounded-lg px-2 py-1 outline-none border ${
                        paymentType === 'teorik'
                          ? 'border-purple-500/40 text-purple-300'
                          : 'border-indigo-500/40 text-indigo-300'
                      }`}
                    >
                      <option value="gunluk">Günlük</option>
                      <option value="haftalik">Haftalık</option>
                      <option value="aylik">Aylık (Örn: Mutfak, Kira, Faturalar)</option>
                      <option value="yillik">Yıllık</option>
                    </select>
                  </div>

                  {/* Sınırsız Tekrar Seçimi */}
                  <div className={`flex items-center justify-between text-xs pt-1 border-t ${
                    paymentType === 'teorik' ? 'border-purple-500/20' : 'border-indigo-500/20'
                  }`}>
                    <span className="text-slate-300">Tekrar Türü:</span>
                    <div className={`flex items-center gap-1.5 bg-slate-800/90 p-0.5 rounded-lg border ${
                      paymentType === 'teorik' ? 'border-purple-500/30' : 'border-indigo-500/30'
                    }`}>
                      <button
                        type="button"
                        onClick={() => setIsUnlimitedRecurrence(true)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                          isUnlimitedRecurrence
                            ? (paymentType === 'teorik' ? 'bg-purple-500 text-white shadow-sm' : 'bg-indigo-500 text-white shadow-sm')
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Sınırsız (Sürekli)
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsUnlimitedRecurrence(false)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                          !isUnlimitedRecurrence
                            ? (paymentType === 'teorik' ? 'bg-purple-500 text-white shadow-sm' : 'bg-indigo-500 text-white shadow-sm')
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Belirli Sayıda
                      </button>
                    </div>
                  </div>

                  {!isUnlimitedRecurrence ? (
                    <>
                      <div className={`flex items-center justify-between text-xs pt-1 border-t ${
                        paymentType === 'teorik' ? 'border-purple-500/20' : 'border-indigo-500/20'
                      }`}>
                        <span className="text-slate-300">
                          {isEditing && editingExpense?.recurrenceBatchId ? 'Üretilecek/Kalan Tekrar Sayısı:' : 'Toplam Tekrar Sayısı:'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={isEditing && editingExpense?.recurrenceBatchId ? remainingRecurrenceCountInput : recurrenceCountInput}
                            onChange={e => {
                              const rawVal = e.target.value.replace(/[^0-9]/g, '');
                              if (isEditing && editingExpense?.recurrenceBatchId) {
                                setRemainingRecurrenceCountInput(rawVal);
                              } else {
                                setRecurrenceCountInput(rawVal);
                                if (rawVal === '') {
                                  setRecurrenceCount(1);
                                } else {
                                  const val = parseInt(rawVal, 10);
                                  setRecurrenceCount(Math.min(val, 120));
                                }
                              }
                            }}
                            onBlur={() => {
                              if (isEditing && editingExpense?.recurrenceBatchId) {
                                if (!remainingRecurrenceCountInput || parseInt(remainingRecurrenceCountInput, 10) < 1) {
                                  setRemainingRecurrenceCountInput('1');
                                } else if (parseInt(remainingRecurrenceCountInput, 10) > 120) {
                                  setRemainingRecurrenceCountInput('120');
                                }
                              } else {
                                if (!recurrenceCountInput || parseInt(recurrenceCountInput, 10) < 1) {
                                  setRecurrenceCount(1);
                                  setRecurrenceCountInput('1');
                                } else if (parseInt(recurrenceCountInput, 10) > 120) {
                                  setRecurrenceCount(120);
                                  setRecurrenceCountInput('120');
                                }
                              }
                            }}
                            className={`w-16 px-2 py-1 bg-slate-800 font-bold text-center text-xs rounded-lg outline-none border ${
                              paymentType === 'teorik'
                                ? 'border-purple-500/50 text-purple-300'
                                : 'border-indigo-500/50 text-indigo-300'
                            }`}
                          />
                          <span className={`text-[11px] font-semibold ${
                            paymentType === 'teorik' ? 'text-purple-300' : 'text-indigo-300'
                          }`}>Kez</span>
                        </div>
                      </div>

                      {/* Başlangıç Tekrar Numarası */}
                      <div className={`flex items-center justify-between text-xs pt-1 border-t ${
                        paymentType === 'teorik' ? 'border-purple-500/20' : 'border-indigo-500/20'
                      }`}>
                        <div className="flex flex-col">
                          <span className={`font-medium ${paymentType === 'teorik' ? 'text-purple-200' : 'text-indigo-200'}`}>
                            {isEditing ? 'Bu Kaydın Tekrar No (Başlangıç):' : 'Başlangıç Tekrar No:'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {isEditing
                              ? 'Bu kaydın tekrar sırasını değiştirebilirsiniz. Gelecek kayıtlar buradan başlayarak artar.'
                              : 'Örn: 5 girilirse tekrarlar 5. Tekrar, 6. Tekrar olarak başlar'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={startRecurrenceNumberInput}
                            onChange={e => {
                              const rawVal = e.target.value.replace(/[^0-9]/g, '');
                              setStartRecurrenceNumberInput(rawVal);
                            }}
                            onBlur={() => {
                              if (!startRecurrenceNumberInput || parseInt(startRecurrenceNumberInput, 10) < 1) {
                                setStartRecurrenceNumberInput(String(editingExpense?.installmentNumber || 1));
                              }
                            }}
                            className={`w-16 px-2 py-1 bg-slate-800 font-bold text-center text-xs rounded-lg outline-none border ${
                              paymentType === 'teorik'
                                ? 'border-purple-500/50 text-purple-300'
                                : 'border-indigo-500/50 text-indigo-300'
                            }`}
                            placeholder="1"
                          />
                          <span className={`text-[11px] font-semibold ${
                            paymentType === 'teorik' ? 'text-purple-400' : 'text-indigo-400'
                          }`}>. Tekrar</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className={`p-1.5 rounded border text-[10px] flex items-center gap-1.5 ${
                      paymentType === 'teorik'
                        ? 'bg-purple-500/20 border-purple-500/30 text-purple-200'
                        : 'bg-indigo-500/20 border-indigo-500/30 text-indigo-200'
                    }`}>
                      <span>♾️</span>
                      <span>Her periyot otomatik tekrarlanır. İleride tutar değişirse sadece geleceğe yansır, geçmiş kayıtlar korunur.</span>
                    </div>
                  )}

                  {/* Onay İstensin mi Ayarı (Sadece gerçek tekrarlayanlar için) */}
                  {paymentType === 'tekrarlayan' && (
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-indigo-500/20">
                      <div className="flex flex-col">
                        <span className="text-indigo-200 font-medium">Günü gelince sorulsun mu?</span>
                        <span className="text-[10px] text-slate-400">Tekrar günü geldiğinde hesaba yansımadan önce onayınızı ister</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={askApproval}
                          onChange={e => setAskApproval(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-500"></div>
                      </label>
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* ANA HARCAMA: 1. Başlık+Not, 2. Tutar, 3. Tarih+Günler */}
          <div className="p-3 bg-slate-800/40 rounded-2xl border border-slate-700/60 shadow-sm space-y-2.5">
            {/* SATIR 1: Başlık + Not/Açıklama İkonu */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-300">
                  Harcama Başlığı
                </label>
                <div className="flex items-center gap-1">
                  {isSplitMode ? (
                    <button
                      type="button"
                      onClick={handleCancelSplitMode}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold text-rose-400 bg-rose-500/15 border border-rose-500/30 hover:bg-rose-500/25 transition-all shadow-sm"
                      title="Ayrımı İptal Et"
                    >
                      Ayrımı Kaldır
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartSplitMode}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all shadow-sm bg-teal-500/20 text-teal-300 border border-teal-500/40 hover:bg-teal-500/30"
                      title="Harcamayı birden fazla satıra ayır"
                    >
                      <Scissors className="w-3 h-3" />
                      <span>Ayır</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Başlık (Örn: Market alışverişi, Kira...)"
                  value={title}
                  onChange={e => handleTitleChange(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 bg-slate-800/90 border border-slate-700 focus:border-emerald-400 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setIsNoteModalOpen(true)}
                  className={`p-2 rounded-xl border shrink-0 transition-all relative ${
                    description.trim()
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                      : 'bg-slate-800/90 border-slate-700 text-slate-400 hover:text-white hover:border-slate-600'
                  }`}
                  title={description.trim() ? `Not: ${description}` : 'Not / Açıklama Ekle'}
                >
                  <StickyNote className="w-4 h-4" />
                  {description.trim() && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400" />
                  )}
                </button>
              </div>
            </div>

            {/* SATIR 2: Toplam Tutar (Miktar) + Olabilirdi Butonu */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-emerald-400">
                  {paymentType === 'firsat'
                    ? 'Kaçan Fırsat Tutarı (TL)'
                    : (paymentType === 'taksitli' && !isAmountTotal ? 'Her Bir Taksit Tutarı (TL)' : 'Tutar (TL)')} <span className="text-rose-400">*</span>
                </label>
                {!isSplitMode && paymentType !== 'firsat' && (() => {
                  const pIdeal = idealAmountInput.trim() ? evaluateFormula(idealAmountInput) : NaN;
                  const hasValidIdeal = !isNaN(pIdeal) && pIdeal >= 0 && rawNumber > pIdeal;
                  return (
                    <button
                      type="button"
                      onClick={() => setIsIdealModalOpen(true)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition-all ${
                        hasValidIdeal
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 hover:bg-amber-500/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-amber-300 hover:border-amber-500/40'
                      }`}
                      title="Bu harcama aslında daha ucuza olabilirdiyse ideal tutarı girin"
                    >
                      <Target className="w-3 h-3" />
                      <span>
                        {hasValidIdeal
                          ? `Olabilirdi: ${formatCurrency(pIdeal)} (${formatCurrency(rawNumber - pIdeal)} fark)`
                          : 'Olabilirdi'}
                      </span>
                    </button>
                  );
                })()}
              </div>
              <div className="relative">
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="0.00 veya =100+200"
                  value={amount}
                  onFocus={() => setFocusedAmountTarget({ type: 'main' })}
                  onBlur={() => {
                    resolveAmountFormula();
                    setFocusedAmountTarget(prev => (prev?.type === 'main' ? null : prev));
                  }}
                  onChange={e => handleAmountChange(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && isFormulaExpression(amount)) {
                      const val = evaluateFormula(amount);
                      if (!isNaN(val) && val > 0) {
                        e.preventDefault();
                        handleAmountChange(String(val));
                      }
                    }
                  }}
                  className="w-full px-3 py-2 pr-10 bg-slate-800/90 border border-emerald-500/40 focus:border-emerald-400 rounded-xl text-white font-bold text-sm placeholder-slate-500 outline-none transition-all"
                />
                <span className="absolute right-3 top-2.5 text-xs text-emerald-400 font-bold pointer-events-none">TL</span>
              </div>
            </div>

            {/* SATIR 3: Tarih ve Hızlı Gün Butonları Yan Yana */}
            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-700/40">
              <div className="relative flex-1 min-w-[130px]">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-800/90 border border-emerald-500/40 focus:border-emerald-400 rounded-xl text-white text-xs outline-none transition-all"
                />
                <Calendar className="w-3.5 h-3.5 absolute right-2.5 top-2 text-slate-400 pointer-events-none" />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setDate(getTodayString())}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    date === getTodayString()
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                  }`}
                >
                  Bugün
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    setDate(yesterday.toISOString().split('T')[0]);
                  }}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    (() => {
                      const y = new Date();
                      y.setDate(y.getDate() - 1);
                      return date === y.toISOString().split('T')[0];
                    })()
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                  }`}
                >
                  Dün
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dayBefore = new Date();
                    dayBefore.setDate(dayBefore.getDate() - 2);
                    setDate(dayBefore.toISOString().split('T')[0]);
                  }}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    (() => {
                      const b = new Date();
                      b.setDate(b.getDate() - 2);
                      return date === b.toISOString().split('T')[0];
                    })()
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                  }`}
                >
                  Önceki
                </button>
              </div>
            </div>

            {/* SATIR BAZLI AYRIM LİSTESİ (Tasarruf rengine göre boyalı + altta minik özellik etiketleri + en altta pasif ekleme satırı) */}
            {isSplitMode && splits.length > 0 && (
              <div className="pt-2 border-t border-slate-700/60 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                  <span className="font-bold text-teal-300 flex items-center gap-1">
                    <Layers className="w-3 h-3 text-teal-400" />
                    <span>Ayrımlar ({splits.length})</span>
                  </span>
                  <span>Tıkla: Detay • Basılı tut / Sağ tık: Sil</span>
                </div>

                {/* Uyarılar */}
                {(() => {
                  const splitsSum = splits.reduce((sum, s) => sum + s.amount, 0);
                  const nonKalanSum = splits.slice(0, -1).reduce((sum, s) => sum + s.amount, 0);
                  const remaining = splits[splits.length - 1]?.amount || 0;

                  if (rawNumber > 0 && nonKalanSum >= rawNumber) {
                    return (
                      <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-300">
                        ⚠️ Toplam tutar ({formatCurrency(rawNumber)}), ayrılan tutarların toplamından ({formatCurrency(nonKalanSum)}) büyük olmalıdır!
                      </div>
                    );
                  }
                  if (rawNumber > 0 && Math.abs(splitsSum - rawNumber) > 0.05) {
                    return (
                      <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-[11px] text-rose-300">
                        ⚠️ Ayrımlar toplamı ({formatCurrency(splitsSum)}), ana tutara ({formatCurrency(rawNumber)}) eşit olmalıdır!
                      </div>
                    );
                  }
                  if (remaining <= 0) {
                    return (
                      <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-300">
                        ⚠️ Kalan tutar 0 TL oldu. Lütfen toplam tutarı veya ayrılan miktarları kontrol ediniz.
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Aktif Ayrım Satırları */}
                <div className="space-y-1.5">
                  {splits.map((sp, idx) => {
                    const isKalanRow = idx === splits.length - 1;
                    const displayTitle = sp.title.trim() || (isKalanRow ? 'Kalan' : '(başlıksız)');
                    const necStyle = SPLIT_ROW_NECESSITY_STYLES[sp.necessity || 'Tanımsız'] || SPLIT_ROW_NECESSITY_STYLES.Tanımsız;
                    const isActionsOpen = activeSplitActionId === sp.id;
                    const lim = limits.find(l => l.id === sp.limitId);
                    const hasMiniBadges =
                      (paymentType !== 'firsat' && sp.necessity && sp.necessity !== 'Tanımsız') ||
                      Boolean(lim) ||
                      sp.tags.length > 0;

                    return (
                      <div key={sp.id} className="relative select-none">
                        <div
                          onPointerDown={() => handleSplitPointerDown(sp.id)}
                          onPointerUp={handleSplitPointerUpOrLeave}
                          onPointerCancel={handleSplitPointerUpOrLeave}
                          onPointerLeave={handleSplitPointerUpOrLeave}
                          onContextMenu={e => {
                            e.preventDefault();
                            setActiveSplitActionId(prev => (prev === sp.id ? null : sp.id));
                          }}
                          onClick={() => {
                            if (isSplitLongPressTriggeredRef.current) {
                              isSplitLongPressTriggeredRef.current = false;
                              return;
                            }
                            if (isActionsOpen) {
                              setActiveSplitActionId(null);
                              return;
                            }
                            setEditingSplitId(sp.id);
                          }}
                          className={`px-3 py-2 rounded-xl border transition-all cursor-pointer space-y-1 ${necStyle.container}`}
                        >
                          {/* Üst Satır: Solda Başlık, Sağda Miktar */}
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold truncate ${necStyle.title}`}>
                              {displayTitle}
                            </span>

                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={e => e.stopPropagation()}
                              onPointerDown={e => e.stopPropagation()}
                            >
                              <span className="text-slate-500 text-xs font-bold">:</span>
                              <input
                                ref={el => {
                                  splitInputRefs.current[sp.id] = el;
                                }}
                                type="text"
                                inputMode="decimal"
                                placeholder="0"
                                autoFocus={newlyCreatedSplitId === sp.id}
                                value={sp.amountInput}
                                onFocus={() => setFocusedAmountTarget({ type: 'split', splitId: sp.id })}
                                onBlur={() => {
                                  handleRowAmountBlur(idx);
                                  setFocusedAmountTarget(prev =>
                                    prev?.type === 'split' && prev.splitId === sp.id ? null : prev
                                  );
                                }}
                                onChange={e => handleRowAmountChange(idx, e.target.value)}
                                onKeyDown={e => {
                                  if (e.key === 'Enter' && isFormulaExpression(sp.amountInput)) {
                                    e.preventDefault();
                                    handleRowAmountBlur(idx);
                                  }
                                }}
                                className={`w-24 px-1.5 py-0.5 bg-slate-950/50 border border-slate-700/60 focus:border-teal-400 rounded-lg text-xs font-black text-right outline-none ${necStyle.amount}`}
                              />
                              <span className="text-[10px] text-slate-400 font-bold">TL</span>
                            </div>
                          </div>

                          {/* Alt Satır: Minik Özellik ve Etiket Rozetleri (ana log kartları gibi) */}
                          {hasMiniBadges && (
                            <div className="flex items-center flex-wrap gap-1 pt-0.5 border-t border-slate-800/40 text-[9px]">
                              {paymentType !== 'firsat' && sp.necessity && sp.necessity !== 'Tanımsız' && (
                                <span className={`px-1.5 py-0.2 rounded border bg-slate-950/50 font-semibold ${necStyle.title} border-current/30`}>
                                  {sp.necessity}
                                </span>
                              )}
                              {lim && (
                                <span className="px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-medium">
                                  {lim.name}
                                </span>
                              )}
                              {sp.tags.map(t => (
                                <span
                                  key={`${sp.id}-tag-${t}`}
                                  className="px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-300 border border-teal-500/25 font-medium"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Basılı Tutunca / Sağ Tıklayınca Açılan Aksiyon Barı (İç içe ayırma iptal edildi) */}
                        {isActionsOpen && (
                          <div
                            onClick={e => e.stopPropagation()}
                            className="mt-1 p-1.5 rounded-xl bg-slate-900 border border-teal-500/40 shadow-xl flex items-center justify-end gap-1.5 animate-in fade-in zoom-in-95 duration-150"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSplitActionId(null);
                                setEditingSplitId(sp.id);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40 hover:bg-teal-500/30 flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Düzenle</span>
                            </button>
                            {!isKalanRow && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSplitActionId(null);
                                  handleDeleteSplitRow(idx);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Sil</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveSplitActionId(null)}
                              className="p-1 text-slate-400 hover:text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* EN ALTTA HER ZAMAN DURAN PASİF "YENİ AYRIM EKLE" SATIRI */}
                  <button
                    type="button"
                    onClick={handleAddSplitFromPassive}
                    className="w-full px-3 py-2 rounded-xl border border-dashed border-slate-700/80 bg-slate-900/30 hover:bg-slate-800/50 hover:border-teal-500/50 text-slate-500 hover:text-teal-300 transition-all flex items-center justify-between gap-2 opacity-70 hover:opacity-100 cursor-pointer"
                    title="Yeni bir ayrım satırı eklemek için tıklayın"
                  >
                    <span className="text-xs font-medium">+ Yeni ayrım ekle...</span>
                    <span className="text-xs font-semibold text-slate-600">: 0 TL</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* GÖRSEL AYIRICI ÇİZGİ / SEPARATOR */}
          <div className="flex items-center gap-2 py-0.5">
            <div className="flex-1 border-t border-slate-800"></div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              {isSplitMode ? 'Ortak Harcama Bilgileri' : 'Masraf Detayları'}
            </span>
            <div className="flex-1 border-t border-slate-800"></div>
          </div>

          {/* Necessity (Tasarruf & İhtiyaç Seviyesi) - Tekli harcamada ve Fırsat HARİCİNDE görünür */}
          {!isSplitMode && paymentType !== 'firsat' && (
          <div className="p-2.5 bg-slate-800/40 rounded-xl border border-slate-800 space-y-1.5">
            <label className="block text-xs font-medium text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-teal-400 font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Tasarruf / İhtiyaç Seviyesi
              </span>
              <span className="text-[10px] text-slate-500">Harcama ne kadar gerekli?</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {NECESSITY_OPTIONS.map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleNecessityChange(opt.id)}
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

          {/* Account & Limit */}
          <div className={`grid grid-cols-1 ${!isSplitMode ? 'sm:grid-cols-2' : ''} gap-2.5`}>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1 flex items-center justify-between">
                <span className="flex items-center space-x-1">
                  <CreditCard className="w-3.5 h-3.5 text-blue-400" />
                  <span>Hesap / Kart</span>
                </span>
                {paymentType === 'firsat' && (
                  <span className="text-[10px] text-amber-400 font-normal">(Bilgi amaçlıdır, bakiyeden para düşmez)</span>
                )}
              </label>
              <select
                value={accountId}
                onChange={e => setAccountId(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-800/80 border border-slate-700 focus:border-emerald-500 rounded-xl text-xs text-white outline-none"
              >
                <option value="">Hesap Dışı (Genel)</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.balance.toLocaleString('tr-TR')} ₺)
                  </option>
                ))}
              </select>
            </div>

            {!isSplitMode && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-300 flex items-center space-x-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span>Bütçe Limiti Eşle</span>
                </label>
                {/* Seçilen limitin son durum rozeti */}
                {(() => {
                  const selectedLimit = limits.find(lim => lim.id === limitId);
                  if (!selectedLimit) return null;
                  const ratio = selectedLimit.targetAmount > 0
                    ? (selectedLimit.spentAmount / selectedLimit.targetAmount) * 100
                    : 0;
                  const pct = Math.round(ratio);

                  // Renk geçişi: %80 ve üstü kızarsın, altında yeşilden sarıya geçiş
                  let badgeColor = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
                  if (pct >= 80) {
                    badgeColor = 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse';
                  } else if (pct >= 50) {
                    badgeColor = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                  }

                  return (
                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${badgeColor}`}>
                      %{pct} • {formatCurrency(selectedLimit.spentAmount)} / {formatCurrency(selectedLimit.targetAmount)}
                    </span>
                  );
                })()}
              </div>

              <select
                value={limitId}
                onChange={e => handleLimitChange(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-800/80 border border-slate-700 focus:border-emerald-500 rounded-xl text-xs text-white outline-none"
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
            )}
          </div>

          {/* Tags - Tekli harcamada görünür */}
          {!isSplitMode && (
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

            {/* Tag Input with Autocomplete Suggestions */}
            <div className="relative">
              <div className="flex space-x-1.5">
                <input
                  type="text"
                  placeholder="Örn: kahve, yemek... (Yazarken önerir)"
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
                  className="flex-1 px-3 py-1.5 bg-slate-800/80 border border-slate-700 focus:border-teal-500 rounded-xl text-xs text-white outline-none placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => handleAddTag(tagInput)}
                  className="px-3 py-1.5 bg-teal-500/10 text-teal-300 border border-teal-500/30 rounded-xl text-xs font-semibold hover:bg-teal-500/20 transition-all shrink-0"
                >
                  Ekle
                </button>
              </div>

              {/* 1. Benzer Etiket Önerileri Dropdown (Yazarken eşleşenler) */}
              {matchingSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-slate-900/95 border border-teal-500/30 rounded-xl shadow-xl backdrop-blur-md p-1.5 flex flex-wrap gap-1 max-h-36 overflow-y-auto">
                  <div className="w-full text-[10px] text-slate-400 px-1 py-0.5 font-medium flex items-center justify-between">
                    <span>Benzer Etiketler:</span>
                    <span className="text-teal-400 text-[9px]">(Tıklayıp ekleyin)</span>
                  </div>
                  {matchingSuggestions.map(suggested => (
                    <button
                      key={suggested}
                      type="button"
                      onClick={() => handleAddTag(suggested)}
                      className="px-2 py-1 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-200 text-xs font-medium border border-teal-500/40 transition-all flex items-center space-x-1"
                    >
                      <span>#{suggested}</span>
                      <span className="text-[10px] opacity-70">+</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selected tags */}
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

            {/* 2. Etiket Öneri Barları: Birlikte Sık Kullanılanlar (Akıllı Öneri), Son Girilenler & En Çok Seçilenler */}
            <div className="space-y-2 pt-1 border-t border-slate-800/80">
              {/* Satır 0: Birlikte Sık Kullanılan Etiketler (Seçili etiketlere göre akıllı 15 öneri) */}
              {coOccurrenceTags.length > 0 && (
                <div className="p-2 rounded-xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-teal-500/10 border border-purple-500/30 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between text-[10px] mb-1 font-semibold">
                    <span className="flex items-center space-x-1 text-purple-300">
                      <Sparkles className="w-3 h-3 text-purple-400" />
                      <span>Birlikte Sık Kullanılanlar</span>
                      <span className="text-purple-400/70 font-normal">({coOccurrenceTags.length})</span>
                    </span>
                    <span className="text-[9px] text-purple-400/80 font-normal">
                      Seçtiklerinizle en çok eşleşenler
                    </span>
                  </div>
                  <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth">
                    {coOccurrenceTags.map(tag => (
                      <button
                        key={`co-${tag}`}
                        type="button"
                        onClick={() => handleAddTag(tag)}
                        className="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center space-x-1 border bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border-purple-500/40 shadow-sm active:scale-95"
                        title="Bu etiketi ekle"
                      >
                        <span>#{tag}</span>
                        <span className="text-[10px] text-purple-300 font-bold">+</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Satır 1: Son Girilen Etiketler */}
              {recentTags.length > 0 && (
                <div>
                  <div className="flex items-center space-x-1 text-[10px] text-slate-400 mb-1 font-medium">
                    <Clock className="w-3 h-3 text-cyan-400" />
                    <span>Son Girilenler</span>
                    <span className="text-slate-600">({recentTags.length})</span>
                  </div>
                  <div className="flex items-center space-x-1.5 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth">
                    {recentTags.map(tag => {
                      const isSelected = tags.includes(tag);
                      return (
                        <button
                          key={`recent-${tag}`}
                          type="button"
                          onClick={() => isSelected ? handleRemoveTag(tag) : handleAddTag(tag)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center space-x-1 border ${
                            isSelected
                              ? 'bg-teal-500/20 text-teal-200 border-teal-500/60 shadow-sm'
                              : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white border-slate-700/80'
                          }`}
                        >
                          <span>#{tag}</span>
                          {isSelected && <span className="text-[9px] text-teal-400 font-bold">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Satır 2: En Çok Seçilen Etiketler */}
              {topTags.length > 0 && (
                <div>
                  <div className="flex items-center space-x-1 text-[10px] text-slate-400 mb-1 font-medium">
                    <TrendingUp className="w-3 h-3 text-amber-400" />
                    <span>En Çok Seçilenler</span>
                    <span className="text-slate-600">({topTags.length})</span>
                  </div>
                  <div className="flex items-center space-x-1.5 overflow-x-auto pb-1.5 no-scrollbar scroll-smooth">
                    {topTags.map(tag => {
                      const isSelected = tags.includes(tag);
                      return (
                        <button
                          key={`top-${tag}`}
                          type="button"
                          onClick={() => isSelected ? handleRemoveTag(tag) : handleAddTag(tag)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center space-x-1 border ${
                            isSelected
                              ? 'bg-amber-500/20 text-amber-200 border-amber-500/60 shadow-sm'
                              : 'bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 hover:text-white border-slate-700/80'
                          }`}
                        >
                          <span>#{tag}</span>
                          {isSelected && <span className="text-[9px] text-amber-400 font-bold">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
          )}

          </div>

          {/* Dinamik Klavye Üstü Operatör & Formül Çubuğu (Sadece herhangi bir tutar kutusu odaktayken görünür) */}
          {focusedAmountTarget && (() => {
            const isMain = focusedAmountTarget.type === 'main';
            const splitIdx = !isMain ? splits.findIndex(s => s.id === focusedAmountTarget.splitId) : -1;
            const currentVal = isMain ? amount : (splitIdx >= 0 ? splits[splitIdx].amountInput : '');
            const isFormula = isFormulaExpression(currentVal);
            const evalVal = evaluateFormula(currentVal);

            const handleOpClick = (op: string) => {
              if (isMain) {
                insertOperator(amountInputRef, amount, handleAmountChange, op);
              } else if (splitIdx >= 0) {
                const spId = focusedAmountTarget.splitId;
                const el = splitInputRefs.current[spId];
                const cur = splits[splitIdx].amountInput;
                if (el) {
                  const start = el.selectionStart ?? cur.length;
                  const end = el.selectionEnd ?? cur.length;
                  const nextVal = cur.slice(0, start) + op + cur.slice(end);
                  handleRowAmountChange(splitIdx, nextVal);
                  setTimeout(() => {
                    el.focus();
                    const pos = start + op.length;
                    el.setSelectionRange(pos, pos);
                  }, 0);
                } else {
                  handleRowAmountChange(splitIdx, cur + op);
                }
              }
            };

            const handleEqualsClick = () => {
              if (isFormula) {
                if (isMain) {
                  resolveAmountFormula();
                } else if (splitIdx >= 0) {
                  handleRowAmountBlur(splitIdx);
                }
              } else {
                handleOpClick('=');
              }
            };

            return (
              <div className="shrink-0 px-3 py-2 bg-slate-950/95 border-t border-emerald-500/40 space-y-1.5 z-20 animate-in slide-in-from-bottom-2 duration-150">
                {isFormula && (
                  <div className="flex items-center justify-between text-[11px] px-1">
                    <span className="text-slate-400">Formül Sonucu:</span>
                    {!isNaN(evalVal) && evalVal >= 0 ? (
                      <span className="font-bold text-emerald-300">= {formatCurrency(evalVal)}</span>
                    ) : (
                      <span className="text-amber-400 font-medium">Hesaplanıyor...</span>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  {(['+', '-', '*', '/', '(', ')'] as const).map(op => (
                    <button
                      key={op}
                      type="button"
                      onMouseDown={e => e.preventDefault()}
                      onClick={() => handleOpClick(op)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 text-emerald-300 font-bold text-sm text-center transition-all select-none shadow-sm"
                    >
                      {op === '*' ? '×' : op === '/' ? '÷' : op}
                    </button>
                  ))}
                  <button
                    type="button"
                    onMouseDown={e => e.preventDefault()}
                    onClick={handleEqualsClick}
                    className={`flex-1 py-1.5 px-2 rounded-lg font-extrabold text-sm text-center transition-all select-none shadow-sm active:scale-95 border ${
                      isFormula && !isNaN(evalVal) && evalVal >= 0
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-800 hover:bg-slate-700 text-teal-300 border-slate-700'
                    }`}
                  >
                    =
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Submit & Action Buttons (Always Visible at Bottom) */}
          <div className="shrink-0 p-3.5 sm:p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between z-10">
            <div>
              {isEditing && (
                <button
                  type="button"
                  onClick={handleDeleteExpense}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 transition-all flex items-center space-x-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Kaydı Sil</span>
                </button>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                İptal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                {isEditing ? 'Güncelle' : 'Kaydet'}
              </button>
            </div>
          </div>

        </form>
      </div>

      {/* Satır Bazlı Ayrım Atama Pop-up Penceresi */}
      {(() => {
        const editingIdx = editingSplitId ? splits.findIndex(s => s.id === editingSplitId) : -1;
        const editingItem = editingIdx >= 0 ? splits[editingIdx] : null;
        const isRemainingRow = editingIdx >= 0 && editingIdx === splits.length - 1;
        const rowLabel = editingIdx >= 0 ? (isRemainingRow ? 'Kalan' : `${editingIdx + 1}. Ayrım`) : '';

        return (
          <SplitItemModal
            isOpen={Boolean(editingItem)}
            item={editingItem}
            rowLabel={rowLabel}
            isRemainingRow={isRemainingRow}
            isOpportunity={paymentType === 'firsat'}
            limits={limits}
            tagParents={tagParents}
            allKnownTags={allKnownTags}
            recentTags={recentTags}
            topTags={topTags}
            onClose={() => setEditingSplitId(null)}
            onSave={(updated, newAmountStr) => {
              if (editingItem) {
                handleSaveSplitItem(editingItem.id, updated);
                if (newAmountStr !== undefined && newAmountStr !== editingItem.amountInput) {
                  handleRowAmountChange(editingIdx, newAmountStr);
                }
              }
            }}
          />
        );
      })()}

      {/* Olabilirdi (İdeal Tutar) Pop-up Penceresi */}
      {isIdealModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsIdealModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Aslında Olabilirdi (İdeal Tutar)</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsIdealModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Örneğin <b className="text-white">{rawNumber > 0 ? formatCurrency(rawNumber) : '1.000 ₺'}</b> harcadınız ama aslında daha uyguna alınabilirdiyse o tutarı girin. Aradaki fark tasarruf analizine yansır.
              </p>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  placeholder="Örn: 700"
                  value={idealAmountInput}
                  onChange={e => setIdealAmountInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setIsIdealModalOpen(false);
                    }
                  }}
                  className="w-full px-3 py-2 pr-10 bg-slate-800/90 border border-amber-500/40 focus:border-amber-400 rounded-xl text-sm font-bold text-right text-amber-200 placeholder-slate-500 outline-none"
                />
                <span className="absolute right-3 top-2.5 text-xs text-amber-400 font-bold pointer-events-none">TL</span>
              </div>
              {(() => {
                const pIdeal = idealAmountInput.trim() ? evaluateFormula(idealAmountInput) : NaN;
                if (isNaN(pIdeal) || pIdeal < 0) return null;
                if (rawNumber > 0 && pIdeal >= rawNumber) {
                  return (
                    <p className="text-[11px] text-rose-400">
                      Olabilirdi tutarı harcama tutarından ({formatCurrency(rawNumber)}) küçük olmalıdır.
                    </p>
                  );
                }
                if (rawNumber > pIdeal) {
                  return (
                    <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 flex items-center justify-between">
                      <span>Tasarruf Farkı:</span>
                      <b className="text-amber-300">{formatCurrency(rawNumber - pIdeal)}</b>
                    </div>
                  );
                }
                return null;
              })()}
            </div>
            <div className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-end gap-2">
              {idealAmountInput.trim() && (
                <button
                  type="button"
                  onClick={() => setIdealAmountInput('')}
                  className="px-3 py-1.5 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  Temizle
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsIdealModalOpen(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Not / Açıklama Pop-up Penceresi */}
      {isNoteModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsNoteModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Harcama Notu / Açıklama</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNoteModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <textarea
                rows={4}
                autoFocus
                placeholder="Detaylar, fiş notu veya ek açıklamalar..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-slate-800/90 border border-slate-700 focus:border-amber-400 rounded-xl text-xs text-white placeholder-slate-500 outline-none resize-none"
              />
            </div>
            <div className="p-3 border-t border-slate-800 bg-slate-900/90 flex items-center justify-end gap-2">
              {description.trim() && (
                <button
                  type="button"
                  onClick={() => setDescription('')}
                  className="px-3 py-1.5 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  Temizle
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsNoteModalOpen(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
