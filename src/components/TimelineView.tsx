import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useExpenses } from '../context/ExpenseContext';
import { formatCurrency, formatDateFormatted, getTodayString } from '../utils/formatters';
import {
  Search,
  Calendar,
  Clock,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Edit,
  Trash2,
  Layers,
  X,
} from 'lucide-react';
import { PeriodPickerModal } from './PeriodPickerModal';
import { TagChips } from './TagChips';
import { BulkEditModal } from './BulkEditModal';

const NECESSITY_BORDER_STYLES: Record<string, { border: string; bg: string; text: string; label: string }> = {
  Fizyolojik: {
    border: 'border-emerald-500/40 hover:border-emerald-400/70',
    bg: 'bg-emerald-950/20',
    text: 'text-emerald-400',
    label: 'Fizyolojik',
  },
  Temel: {
    border: 'border-blue-500/40 hover:border-blue-400/70',
    bg: 'bg-blue-950/20',
    text: 'text-blue-400',
    label: 'Temel',
  },
  Makul: {
    border: 'border-purple-500/40 hover:border-purple-400/70',
    bg: 'bg-purple-950/20',
    text: 'text-purple-300',
    label: 'Makul',
  },
  Kaçınılabilir: {
    border: 'border-amber-500/40 hover:border-amber-400/70',
    bg: 'bg-amber-950/20',
    text: 'text-amber-400',
    label: 'Kaçınılabilir',
  },
  Gereksiz: {
    border: 'border-amber-500/40 hover:border-amber-400/70',
    bg: 'bg-amber-950/20',
    text: 'text-amber-400',
    label: 'Kaçınılabilir',
  },
  İsraf: {
    border: 'border-rose-500/50 hover:border-rose-400/80',
    bg: 'bg-rose-950/25',
    text: 'text-rose-400',
    label: 'İsraf',
  },
  Tanımsız: {
    border: 'border-slate-800 hover:border-slate-700',
    bg: 'bg-slate-900/60',
    text: 'text-slate-400',
    label: 'Tanımsız',
  },
  Kayıtsız: {
    border: 'border-slate-800 hover:border-slate-700',
    bg: 'bg-slate-900/60',
    text: 'text-slate-400',
    label: 'Tanımsız',
  },
};

interface TimelineViewProps {
  onAddExpenseForDate?: (dateStr: string) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({ onAddExpenseForDate }) => {
  const {
    expenses,
    accounts,
    limits,
    setEditingExpense,
    approveExpense,
    snoozeExpense,
    deleteExpense,
    bulkDeleteExpenses,
    ignoredDuplicateGroups,
    ignoreDuplicateGroup,
  } = useExpenses();
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selection state for log entries
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<Set<string>>(new Set());
  const [isBulkEditModalOpen, setIsBulkEditModalOpen] = useState(false);

  // Duplicate / repeating expense detection & quick-check modal state
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);

  // Approval date-choice modal state
  const [approvingExpense, setApprovingExpense] = useState<(typeof expenses)[0] | null>(null);
  const [showCustomApproveDate, setShowCustomApproveDate] = useState(false);
  const [customApproveDate, setCustomApproveDate] = useState(getTodayString());

  const handleOpenApproveModal = (item: (typeof expenses)[0]) => {
    setApprovingExpense(item);
    setShowCustomApproveDate(false);
    setCustomApproveDate(getTodayString());
  };

  const handleIgnoreDuplicateGroup = (groupKey: string) => {
    ignoreDuplicateGroup(groupKey);
  };

  // Günü gelip onay bekleyen taksitli veya tekrarlı harcamalar
  const todayStr = getTodayString();
  const allDuePendingExpenses = expenses.filter(
    exp => exp.askApproval && (exp.pendingApproval || (exp.status === 'pending' && exp.date <= todayStr))
  ).sort((a, b) => a.date.localeCompare(b.date));

  // Bugün sorulacak olanlar (ertelenmemiş veya erteleme günü gelmiş olanlar)
  const pendingApprovalExpenses = allDuePendingExpenses.filter(
    exp => !exp.snoozedUntil || exp.snoozedUntil <= todayStr
  );

  // Ertelenmiş olanlar (o ayın listesinin en altında görünür)
  const snoozedPendingExpenses = allDuePendingExpenses.filter(
    exp => Boolean(exp.snoozedUntil && exp.snoozedUntil > todayStr)
  );

  // Ref to track long-press timer and state
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressTriggeredRef = React.useRef(false);

  // Month filter in YYYY-MM format, default to current month
  const todayDate = new Date();
  const currentMonthKey = todayDate.toISOString().substring(0, 7);
  
  // Calculate next month (en yakın bir sonraki ay)
  const nextMonthDate = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 1);
  const nextMonthKey = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>(currentMonthKey);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState<boolean>(false);

  // Unique YYYY-MM months available including next month and current month
  const availableMonths = Array.from(
    new Set(expenses.map(e => e.date.substring(0, 7)))
  );
  if (!availableMonths.includes(currentMonthKey)) {
    availableMonths.push(currentMonthKey);
  }
  if (!availableMonths.includes(nextMonthKey)) {
    availableMonths.push(nextMonthKey);
  }
  // Sort from nearest upcoming/current month to older months (descending order)
  availableMonths.sort((a, b) => b.localeCompare(a));

  // EXPENSES: If future month is explicitly chosen, show that month's entries; otherwise limit to today (Teorik harcamalar gerçek log günlüğünde yer almaz)
  const activePeriodExpenses = expenses.filter(exp => {
    if (exp.isTheoretical || exp.paymentType === 'teorik') return false;
    if (selectedMonthFilter !== 'all' && selectedMonthFilter.length === 7 && selectedMonthFilter > currentMonthKey) {
      return exp.date.startsWith(selectedMonthFilter);
    }
    return exp.date <= todayStr;
  });

  // Filtered expenses list based on search, category, and month/year
  const filteredExpenses = activePeriodExpenses.filter(exp => {
    const matchesSearch =
      (exp.title && exp.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (exp.description && exp.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (exp.tags || []).some(t => t.toLowerCase().includes(searchTerm.toLowerCase())) ||
      exp.amount.toString().includes(searchTerm);

    const matchesMonth = selectedMonthFilter !== 'all' ? exp.date.startsWith(selectedMonthFilter) : true;

    return matchesSearch && matchesMonth;
  });

  // Detect potential duplicate expenses (same date + same amount, excluding same splitBatchId)
  const duplicateGroups = useMemo(() => {
    const map = new Map<string, typeof filteredExpenses>();
    filteredExpenses.forEach(exp => {
      const key = `${exp.date}__${exp.amount.toFixed(2)}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(exp);
    });

    const groups: { key: string; date: string; amount: number; items: typeof filteredExpenses }[] = [];
    map.forEach((items, key) => {
      if (items.length < 2) return;
      // Ignore if all items belong to the exact same splitBatchId
      const uniqueBatches = new Set(items.map(i => i.splitBatchId).filter(Boolean));
      if (uniqueBatches.size === 1 && items.every(i => Boolean(i.splitBatchId))) return;

      // Build a signature including item IDs so if a new 3rd duplicate is added later, it alerts again
      const groupSignature = `${key}__${items.map(i => i.id).sort().join(',')}`;
      if (ignoredDuplicateGroups.includes(groupSignature)) return;

      groups.push({
        key: groupSignature,
        date: items[0].date,
        amount: items[0].amount,
        items,
      });
    });

    return groups.sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredExpenses, ignoredDuplicateGroups]);

  const duplicateExpenseIds = useMemo(() => {
    const set = new Set<string>();
    duplicateGroups.forEach(g => g.items.forEach(i => set.add(i.id)));
    return set;
  }, [duplicateGroups]);

  // Dynamic calculations:
  // 1. Total of currently displayed (filtered) expenses (Fırsat kayıtları nakit çıkışı değildir)
  const displayedCashExpenses = filteredExpenses.filter(e => e.paymentType !== 'firsat' && !e.isOpportunity);
  const displayedTotalSpent = displayedCashExpenses.reduce((sum, e) => sum + e.amount, 0);
  const displayedOpportunitiesTotal = filteredExpenses
    .filter(e => e.paymentType === 'firsat' || e.isOpportunity)
    .reduce((sum, e) => sum + e.amount, 0);
  const displayedCount = filteredExpenses.length;

  // 2. Total of selected expenses (among all expenses or filtered)
  const selectedExpenses = filteredExpenses.filter(e => selectedExpenseIds.has(e.id));
  const selectedCashExpenses = selectedExpenses.filter(e => e.paymentType !== 'firsat' && !e.isOpportunity);
  const selectedTotalSpent = selectedCashExpenses.reduce((sum, e) => sum + e.amount, 0);
  const selectedOpportunitiesTotal = selectedExpenses
    .filter(e => e.paymentType === 'firsat' || e.isOpportunity)
    .reduce((sum, e) => sum + e.amount, 0);
  const isSelectionActive = selectedExpenseIds.size > 0;

  // Toggle selection for an expense
  const toggleExpenseSelection = (id: string) => {
    setSelectedExpenseIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedExpenseIds(new Set());
  };

  const handleSelectAllVisible = () => {
    if (selectedExpenseIds.size === filteredExpenses.length && filteredExpenses.length > 0) {
      clearSelection();
    } else {
      setSelectedExpenseIds(new Set(filteredExpenses.map(e => e.id)));
    }
  };

  const handleBulkDelete = () => {
    const count = selectedExpenseIds.size;
    if (count === 0) return;
    if (
      confirm(
        `Seçili ${count} harcama kaydını kalıcı olarak silmek istediğinizden emin misiniz?\n\nBu işlem geri alınamaz.`
      )
    ) {
      bulkDeleteExpenses(Array.from(selectedExpenseIds));
      clearSelection();
    }
  };

  // Group by date
  const groupedByDate = filteredExpenses.reduce<{ [dateKey: string]: typeof expenses }>((acc, exp) => {
    if (!acc[exp.date]) acc[exp.date] = [];
    acc[exp.date].push(exp);
    return acc;
  }, {});

  // Sort dates descending
  const sortedDates = Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a));

  const formatMonthName = (yearMonth: string) => {
    if (yearMonth === 'all') return 'Tüm Dönemler';
    if (yearMonth.length === 4) return `${yearMonth} Yılı`;
    const [year, month] = yearMonth.split('-');
    const monthNames = [
      'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
      'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
    ];
    const monthIdx = parseInt(month, 10) - 1;
    return `${monthNames[monthIdx] || month} ${year}`;
  };

  // Long press event handlers for touch and mouse
  const handlePointerDown = (expenseId: string) => {
    isLongPressTriggeredRef.current = false;
    longPressTimerRef.current = setTimeout(() => {
      isLongPressTriggeredRef.current = true;
      toggleExpenseSelection(expenseId);
      // Optional subtle vibration feedback if supported
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(40); } catch (_) {}
      }
    }, 450); // 450ms long press threshold
  };

  const handlePointerUpOrLeave = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCardClick = (expense: (typeof expenses)[0]) => {
    // If long press just triggered, ignore click event
    if (isLongPressTriggeredRef.current) {
      isLongPressTriggeredRef.current = false;
      return;
    }

    // If selection mode is active, clicking toggles selection instead of opening editor
    if (selectedExpenseIds.size > 0) {
      toggleExpenseSelection(expense.id);
      return;
    }

    // Otherwise standard behavior: open edit modal
    setEditingExpense(expense);
  };

  const renderExpenseCard = (expense: (typeof expenses)[0]) => {
    const account = accounts.find(a => a.id === expense.accountId);
    const limit = limits.find(l => l.id === expense.limitId);
    const rawLvl = (expense.necessity || 'Tanımsız') as string;
    const styleInfo = NECESSITY_BORDER_STYLES[rawLvl] || NECESSITY_BORDER_STYLES['Tanımsız'];

    const isSelected = selectedExpenseIds.has(expense.id);

    return (
      <div key={expense.id} className="relative group select-none">
        {/* Card Container - Basılı tutunca seçilir, seçim modunda tıkla seç/bırak, normalde tıkla düzenle */}
        <div
          onPointerDown={() => handlePointerDown(expense.id)}
          onPointerUp={handlePointerUpOrLeave}
          onPointerCancel={handlePointerUpOrLeave}
          onPointerLeave={handlePointerUpOrLeave}
          onClick={() => handleCardClick(expense)}
          className={`p-2 sm:p-2.5 rounded-xl border transition-all ${
            isSelected
              ? 'border-2 border-emerald-400 bg-emerald-950/40 ring-2 ring-emerald-400/40 shadow-lg shadow-emerald-950/40'
              : `${styleInfo.border} ${styleInfo.bg} hover:border-teal-500/60 hover:shadow-lg hover:shadow-teal-950/20`
          } active:scale-[0.99] backdrop-blur-sm flex flex-col gap-1.5 relative cursor-pointer`}
          title={isSelectionActive ? 'Seçimi aç/kapat' : 'Düzenlemek için tıkla, seçmek için basılı tut'}
        >
          {/* Selected check indicator badge */}
          {isSelected && (
            <div className="absolute -top-1.5 -right-1.5 z-20 bg-emerald-500 text-slate-950 rounded-full w-5 h-5 flex items-center justify-center font-bold text-xs shadow-md border border-slate-900 animate-in zoom-in-75 duration-150">
              ✓
            </div>
          )}
          {/* Top Row: Category (Left), Middle Info, Amount & Installment (Right) */}
          <div className="flex items-start justify-between gap-2">
            
            {/* 1. LEFT: Necessity badge */}
            {expense.paymentType !== 'firsat' && !expense.isOpportunity && (
              <div className="flex flex-col items-start gap-1 flex-shrink-0">
                <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border bg-slate-900/60 ${styleInfo.text} border-current/30 truncate`}>
                  {styleInfo.label}
                </span>
              </div>
            )}

            {/* 2. MIDDLE: Title, Description, Account & Limit */}
            <div className="flex-1 min-w-0 space-y-0.5 px-1">
              <div className="flex items-center space-x-1.5 flex-wrap">
                <h4 className="font-semibold text-slate-100 text-xs sm:text-sm truncate">
                  {expense.title || 'Başlıksız Harcama'}
                </h4>
                {duplicateExpenseIds.has(expense.id) && (
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 shrink-0"
                    title="Aynı gün ve tutarda birden fazla kayıt bulundu"
                  >
                    ⚠️ Tekrar
                  </span>
                )}
                {expense.splitBatchId && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    {expense.splitTitle || (expense.splitOriginalTotal ? `Ayrım (${formatCurrency(expense.splitOriginalTotal)})` : 'Ayrım')}
                  </span>
                )}
                {account ? (
                  <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                    {account.name}
                  </span>
                ) : (
                  <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700/70">
                    Hesap Dışı
                  </span>
                )}
                {limit && (
                  <span className="text-[9px] font-medium px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {limit.name}
                  </span>
                )}
              </div>

              {expense.description && (
                <p className="text-[11px] text-slate-400 line-clamp-1">
                  {expense.description}
                </p>
              )}
            </div>

            {/* 3. RIGHT: Amount & Underneath Payment Details */}
            <div className="flex flex-col items-end flex-shrink-0 text-right">
              <span className={`text-xs sm:text-sm font-extrabold ${expense.paymentType === 'firsat' || expense.isOpportunity ? 'text-amber-400' : 'text-slate-100'}`}>
                {formatCurrency(expense.amount)}
              </span>
              {expense.idealAmount !== undefined && expense.idealAmount < expense.amount && expense.paymentType !== 'firsat' && !expense.isOpportunity && (
                <span
                  className="text-[9px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded mt-0.5"
                  title={`Aslında ${formatCurrency(expense.idealAmount)} olabilirdi`}
                >
                  🎯 {formatCurrency(expense.amount - expense.idealAmount)} fark
                </span>
              )}

              {/* Payment Type, Installment Progress, and Total Amount Below Price */}
              <div className="mt-0.5 flex flex-col items-end">
                {expense.paymentType === 'firsat' || expense.isOpportunity ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    🎯 Fırsat
                  </span>
                ) : expense.paymentType === 'taksitli' ? (
                  <>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {expense.installmentNumber ? `${expense.installmentNumber}. / ${expense.installmentCount} Taksit` : `${expense.installmentCount} Taksit`}
                    </span>
                    {expense.totalAmount && (
                      <span className="text-[9px] text-slate-400 font-medium mt-0.2">
                        (Top: {formatCurrency(expense.totalAmount)})
                      </span>
                    )}
                  </>
                ) : expense.paymentType === 'tekrarlayan' ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {expense.isUnlimitedRecurrence ? 'Sürekli Tekrar' : `${expense.installmentNumber || 1}. Tekrar`}
                  </span>
                ) : (
                  <span className="text-[9px] font-medium text-teal-400 opacity-90">
                    Peşin
                  </span>
                )}
                {expense.askApproval && (expense.pendingApproval || (expense.status === 'pending' && expense.date <= todayStr)) && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 mt-0.5 animate-pulse">
                    Onay Bekliyor
                  </span>
                )}
              </div>
            </div>

          </div>

          {/* Bottom Row: Tags extending full width, horizontally scrollable */}
          {expense.tags && expense.tags.length > 0 && (
            <div className="w-full overflow-x-auto no-scrollbar flex items-center gap-1 pt-1 border-t border-slate-800/40">
              <TagChips tags={expense.tags} size="xs" />
            </div>
          )}

        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      
      {/* 1-ROW UNIFIED COMPACT BAR: Search + Month + Category Filter In Same Row */}
      <div className="glass-panel p-1.5 sm:p-2 rounded-xl flex items-center gap-1.5 sm:gap-2 w-full max-w-full overflow-hidden">
        
        {/* Search Input (Expands to fill available space, min-w-0 to prevent horizontal stretch) */}
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            placeholder="Ara..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-6 pr-1.5 py-1.5 bg-slate-800/90 border border-slate-700/80 focus:border-emerald-500 rounded-lg text-xs text-slate-100 placeholder-slate-400 outline-none"
          />
          <Search className="w-3.5 h-3.5 absolute left-1.5 top-2 text-slate-400 pointer-events-none" />
        </div>

        {/* Period Picker Trigger Button */}
        <button
          type="button"
          onClick={() => setIsPeriodModalOpen(true)}
          className="flex items-center space-x-1.5 bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700/80 px-2 py-1.5 rounded-lg shrink-0 max-w-[130px] sm:max-w-none transition-colors"
          title="Dönem Seçimi Yap"
        >
          <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold text-emerald-400 truncate">
            {formatMonthName(selectedMonthFilter)}
          </span>
        </button>

      </div>

      {/* Summary Cards - Dynamically reflects either displayed results (filter/search) or selected logs */}
      <div className="grid grid-cols-2 gap-2">
        {/* Left Card: Shows either Selected Logs total or Displayed (Filtered) total */}
        <div className={`glass-card p-2 sm:p-2.5 rounded-xl border-l-2 sm:border-l-4 transition-all relative flex items-center justify-between ${
          isSelectionActive 
            ? 'border-l-emerald-400 bg-emerald-950/30 border border-emerald-500/40 ring-1 ring-emerald-500/30' 
            : 'border-l-emerald-500'
        }`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between pr-1">
              <p className="text-[10px] text-slate-300 font-bold truncate">
                {isSelectionActive
                  ? `Seçili Toplam (${selectedExpenseIds.size})`
                  : (selectedMonthFilter === 'all'
                      ? (searchTerm ? 'Filtrelenen Toplam' : 'Tüm Dönemler')
                      : `${formatMonthName(selectedMonthFilter)} Toplamı`)}
              </p>
              {isSelectionActive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearSelection();
                  }}
                  className="text-[9px] text-emerald-300 hover:text-emerald-100 underline ml-1 cursor-pointer shrink-0"
                  title="Seçimleri Temizle"
                >
                  Temizle
                </button>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xs sm:text-base font-black text-emerald-400 mt-0.5 truncate">
                {formatCurrency(isSelectionActive ? selectedTotalSpent : displayedTotalSpent)}
              </span>
              {((isSelectionActive ? selectedOpportunitiesTotal : displayedOpportunitiesTotal) > 0) && (
                <span className="text-[10px] text-amber-400 font-bold" title="Kaçan Fırsat Tutarı (Nakit çıkışı değil)">
                  (+{formatCurrency(isSelectionActive ? selectedOpportunitiesTotal : displayedOpportunitiesTotal)} Fırsat)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Card: Transaction count for the displayed / selected records */}
        <div className="glass-card p-2 sm:p-2.5 rounded-xl border-l-2 sm:border-l-4 border-l-teal-500 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[10px] text-slate-400 font-medium truncate">
              {isSelectionActive 
                ? 'Seçili Adet' 
                : (selectedMonthFilter === 'all' ? 'Gösterilen İşlem' : `${formatMonthName(selectedMonthFilter)} İşlem`)}
            </p>
            <p className="text-xs sm:text-base font-black text-slate-100 mt-0.5 truncate">
              {isSelectionActive ? `${selectedExpenseIds.size} Adet` : `${displayedCount} Adet`}
            </p>
          </div>
          <span className="text-[10px] text-teal-400/80 font-medium hidden sm:inline shrink-0">
            {sortedDates.length} Aktif Gün
          </span>
        </div>
      </div>

      {/* Olası Tekrar Eden (Mükerrer) Harcama Uyarı Bandı */}
      {duplicateGroups.length > 0 && (
        <div className="p-2.5 sm:p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 flex items-center justify-between gap-2 animate-in fade-in duration-200">
          <div className="flex items-center space-x-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-xs text-rose-200 font-medium truncate">
              <b className="text-rose-300">{duplicateGroups.length} grupta</b> olası tekrar eden harcama tespit edildi
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsDuplicateModalOpen(true)}
            className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-[11px] shrink-0 transition-all active:scale-95 shadow-sm"
          >
            Hızlı Kontrol Et
          </button>
        </div>
      )}

      {/* Onay Bekleyen Günü Gelmiş Harcamalar Paneli (Önce onay sorulan taksitli / tekrarlı harcamalar) */}
      {pendingApprovalExpenses.length > 0 && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 shadow-xl space-y-3 animate-in fade-in-50 duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 animate-bounce" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-amber-300">
                  Günü Gelen Harcama Onayları ({pendingApprovalExpenses.length})
                </h3>
                <p className="text-[10px] text-slate-400 leading-tight">
                  Bu harcamanın günü geldi. Hesaba yansımadan önce onaylayabilir veya düzenleyebilirsiniz.
                </p>
              </div>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
              Onay Bekliyor
            </span>
          </div>

          <div className="space-y-2">
            {pendingApprovalExpenses.map(item => {
              const account = accounts.find(a => a.id === item.accountId);

              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-md"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center space-x-1.5 flex-wrap">
                      <span className="font-bold text-xs sm:text-sm text-slate-100">
                        {item.title || 'Başlıksız Harcama'}
                      </span>
                      {account && (
                        <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {account.name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 text-[10px] text-slate-400">
                      <span>Vade Tarihi: <b className="text-amber-300">{formatDateFormatted(item.date)}</b></span>
                      <span>•</span>
                      <span>
                        {item.paymentType === 'taksitli'
                          ? (item.installmentNumber ? `${item.installmentNumber}. / ${item.installmentCount} Taksit` : `${item.installmentCount} Taksit`)
                          : `${item.installmentNumber || 1}. Tekrar`}
                      </span>
                    </div>

                    {item.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-1">{item.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                    <div className="text-left sm:text-right mr-1">
                      <span className="text-xs sm:text-sm font-extrabold text-amber-400 block">
                        {formatCurrency(item.amount)}
                      </span>
                      <span className="text-[9px] text-slate-400 block">
                        {item.totalAmount ? `Top: ${formatCurrency(item.totalAmount)}` : 'Harcama'}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5">
                      {/* Ertele Butonu - Ertesi güne erteler, bugün bir daha üstte çıkmaz */}
                      <button
                        type="button"
                        onClick={() => snoozeExpense(item.id)}
                        className="px-2 py-1 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center space-x-1 transition-all"
                        title="Ertesi güne ertele (Bugün bir daha sorulmaz, ay sonunda görüntülenebilir)"
                      >
                        <Clock className="w-3 h-3" />
                        <span>Ertele</span>
                      </button>

                      {/* Düzenle Butonu - Bireysel harcama olarak modal açılır, yapılan değişiklik sadece bu kaydı etkiler */}
                      <button
                        type="button"
                        onClick={() => setEditingExpense(item)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center space-x-1 transition-all"
                        title="Bu harcamayı düzenle (Sadece bu logu etkiler)"
                      >
                        <Edit className="w-3 h-3 text-teal-400" />
                        <span className="hidden xs:inline">Değiştir</span>
                      </button>

                      {/* Onayla Butonu - Tarih seçim penceresi açar */}
                      <button
                        type="button"
                        onClick={() => handleOpenApproveModal(item)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center space-x-1 shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        title="Harcamayı onayla ve tarihini seçerek hesaba yansıt"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Onayla</span>
                      </button>

                      {/* Sil / İptal Et */}
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Bu günü gelmiş harcamayı silmek/iptal etmek istiyor musunuz?')) {
                            deleteExpense(item.id);
                          }
                        }}
                        className="p-1 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                        title="Bu harcamayı sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Daily Timeline Journal (Past and Present Only) */}
      {sortedDates.length === 0 ? (
        <div className="glass-panel p-8 text-center rounded-xl space-y-2">
          <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
          <h3 className="text-xs sm:text-sm font-semibold text-slate-300">Bu dönemde kaydedilmiş harcama yok</h3>
          <p className="text-[11px] text-slate-500">Yeni bir masraf eklemek için sağ üstteki "Harcama Ekle" butonunu kullanın.</p>
        </div>
      ) : (
        <div id="today-journal-anchor" className="space-y-3">
          {sortedDates.map(dateKey => {
            const dayExpenses = groupedByDate[dateKey];
            const dayTotal = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
            const isToday = dateKey === todayStr;

            return (
              <div key={dateKey} className="space-y-1">
                
                {/* Day Header Banner (Tıklanınca o tarihe yeni harcama ekleme penceresi açılır) */}
                <button
                  type="button"
                  onClick={() => onAddExpenseForDate?.(dateKey)}
                  title={`${formatDateFormatted(dateKey)} tarihine yeni harcama eklemek için tıklayın`}
                  className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs shadow-sm transition-all cursor-pointer active:scale-[0.99] text-left group ${
                    isToday
                      ? 'bg-teal-950/40 hover:bg-teal-950/60 border-teal-500/70 hover:border-teal-400 text-teal-300'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/60 hover:border-teal-500/50 text-slate-100'
                  }`}
                >
                  <div className="flex items-center space-x-1.5">
                    <span className="font-bold">
                      {formatDateFormatted(dateKey)}
                    </span>
                    {isToday && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-500 text-slate-950 font-black">
                        BUGÜN
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-700 text-slate-300 font-medium">
                      {dayExpenses.length}
                    </span>
                    <span className="text-[10px] text-teal-400/80 group-hover:text-teal-300 font-semibold transition-colors">
                      + Ekle
                    </span>
                  </div>
                  <div className="font-extrabold text-emerald-400">
                    {formatCurrency(dayTotal)}
                  </div>
                </button>

                {/* Day Expense Items */}
                <div className="space-y-1">
                  {dayExpenses.map(renderExpenseCard)}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Ertelenen Onaylar (Seçili ayın listesinin en sonunda görünür) */}
      {(() => {
        const visibleSnoozed = snoozedPendingExpenses.filter(exp =>
          selectedMonthFilter !== 'all' ? exp.date.startsWith(selectedMonthFilter) : true
        );
        if (visibleSnoozed.length === 0) return null;
        return (
          <div className="p-3 rounded-2xl bg-slate-900/80 border border-amber-500/30 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-amber-300">
                    Ertelenen Onaylar ({visibleSnoozed.length})
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Ertesi gün tekrar sorulacak. İsterseniz buradan hemen onaylayabilirsiniz.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              {visibleSnoozed.map(item => {
                const account = accounts.find(a => a.id === item.accountId);
                return (
                  <div
                    key={`snoozed-${item.id}`}
                    className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <span className="font-bold text-xs text-slate-100">
                          {item.title || 'Başlıksız Harcama'}
                        </span>
                        {account && (
                          <span className="text-[10px] font-medium px-1.5 py-0.2 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
                            {account.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Vade: <b className="text-amber-300">{formatDateFormatted(item.date)}</b>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
                      <span className="text-xs font-extrabold text-amber-400">
                        {formatCurrency(item.amount)}
                      </span>
                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingExpense(item)}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                        >
                          Değiştir
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenApproveModal(item)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center space-x-1"
                        >
                          <CheckCircle className="w-3 h-3" />
                          <span>Onayla</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Bu ertelenmiş harcamayı silmek istiyor musunuz?')) {
                              deleteExpense(item.id);
                            }
                          }}
                          className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/10"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Helpful Hint */}
      <div className="text-center py-1 text-[10px] text-slate-500">
        💡 İpucu: Düzenlemek veya silmek için harcama kartına <b>basılı tutun</b> (veya sağ tıklayın).
      </div>

      {/* Period Picker Modal */}
      <PeriodPickerModal
        isOpen={isPeriodModalOpen}
        onClose={() => setIsPeriodModalOpen(false)}
        value={selectedMonthFilter}
        onChange={setSelectedMonthFilter}
        themeColor="emerald"
        availableMonths={availableMonths}
      />

      {/* FLOATING TOPLU İŞLEM MODÜLÜ */}
      {isSelectionActive && (
        <div className="fixed bottom-14 sm:bottom-16 left-1/2 -translate-x-1/2 z-50 w-[95%] sm:w-auto max-w-lg bg-slate-900/95 border border-emerald-500/50 backdrop-blur-xl shadow-2xl shadow-emerald-950/60 rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-2.5 sm:gap-4 animate-in fade-in slide-in-from-bottom-5 duration-200 ring-1 ring-emerald-500/30">
          
          {/* Sol Kısım: Seçim Sayacı ve Tutarı */}
          <div className="flex items-center space-x-2.5 min-w-0 pr-1">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center text-xs font-black shrink-0">
              {selectedExpenseIds.size}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                <span>{selectedExpenseIds.size} log seçildi</span>
                <button
                  type="button"
                  onClick={handleSelectAllVisible}
                  className="text-[10px] text-teal-400 hover:text-teal-300 underline font-normal cursor-pointer"
                >
                  {selectedExpenseIds.size === filteredExpenses.length ? 'Bırak' : 'Tümünü Seç'}
                </button>
              </div>
              <div className="text-[11px] text-emerald-400 font-extrabold truncate">
                {formatCurrency(selectedTotalSpent)}
                {selectedOpportunitiesTotal > 0 && (
                  <span className="text-[10px] text-amber-400 font-medium ml-1">
                    (+{formatCurrency(selectedOpportunitiesTotal)} Fırsat)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Sağ Kısım: Düzenle, Sil ve Çarpı (İptal) Butonları */}
          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Düzenleme Butonu (Pop up screen açar) */}
            <button
              type="button"
              onClick={() => setIsBulkEditModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-500/40 text-xs font-bold flex items-center space-x-1.5 shadow-sm active:scale-95 transition-all"
              title="Seçili harcamaları toplu düzenle"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Düzenle</span>
            </button>

            {/* Silme Butonu */}
            <button
              type="button"
              onClick={handleBulkDelete}
              className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold flex items-center space-x-1.5 shadow-sm active:scale-95 transition-all"
              title="Seçili harcamaları toplu sil"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Sil</span>
            </button>

            {/* Çarpı ile İptal Butonu */}
            <button
              type="button"
              onClick={clearSelection}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-all active:scale-95"
              title="Seçimi İptal Et"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

        </div>
      )}

      {/* TOPLU DÜZENLEME MODALI (POP UP SCREEN) */}
      <BulkEditModal
        isOpen={isBulkEditModalOpen}
        onClose={() => setIsBulkEditModalOpen(false)}
        selectedExpenseIds={Array.from(selectedExpenseIds)}
        onSuccess={() => {
          clearSelection();
        }}
      />

      {/* ONAY TARİH SEÇİM MODALI (Kendi Günü / Bugün / Başka Gün) */}
      {approvingExpense && createPortal(
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setApprovingExpense(null)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-emerald-500/40 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Harcamayı Hangi Güne Yazalım?
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {approvingExpense.title || 'Harcama'} • <b className="text-emerald-400">{formatCurrency(approvingExpense.amount)}</b>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApprovingExpense(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              {/* 1. Kendi işaretlendiği güne yaz */}
              <button
                type="button"
                onClick={() => {
                  approveExpense(approvingExpense.id, { date: approvingExpense.date });
                  setApprovingExpense(null);
                }}
                className="w-full p-3 rounded-xl bg-slate-800/80 hover:bg-emerald-500/15 border border-slate-700 hover:border-emerald-500/50 text-left flex items-center justify-between transition-all cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-white">Kendi Gününe Yaz</div>
                  <div className="text-[11px] text-slate-400">
                    İşaretlenen vade tarihi: <b className="text-amber-300">{formatDateFormatted(approvingExpense.date)}</b>
                  </div>
                </div>
                <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
              </button>

              {/* 2. Kabul edilen güne (Bugüne) yaz */}
              <button
                type="button"
                onClick={() => {
                  approveExpense(approvingExpense.id, { date: todayStr });
                  setApprovingExpense(null);
                }}
                className="w-full p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-left flex items-center justify-between transition-all cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-300">Bugüne Yaz (Kabul Edilen Gün)</div>
                  <div className="text-[11px] text-slate-300">
                    Bugünün tarihi: <b className="text-emerald-300">{formatDateFormatted(todayStr)}</b>
                  </div>
                </div>
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              </button>

              {/* 3. Başka güne yaz */}
              <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/80 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowCustomApproveDate(prev => !prev)}
                  className="w-full text-left flex items-center justify-between text-xs font-bold text-teal-300"
                >
                  <span>Başka Güne Yaz</span>
                  <span className="text-[10px] text-slate-400">
                    {showCustomApproveDate ? 'Gizle ▲' : 'Tarih Seç ▼'}
                  </span>
                </button>

                {showCustomApproveDate && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-700/60">
                    <input
                      type="date"
                      value={customApproveDate}
                      onChange={e => setCustomApproveDate(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-teal-500/40 focus:border-teal-400 rounded-xl text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customApproveDate) return;
                        approveExpense(approvingExpense.id, { date: customApproveDate });
                        setApprovingExpense(null);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs shrink-0 transition-colors"
                    >
                      Onayla
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 border-t border-slate-800 bg-slate-900/95 flex justify-end">
              <button
                type="button"
                onClick={() => setApprovingExpense(null)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800"
              >
                İptal
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* TEKRAR EDEN HARCAMA HIZLI KONTROL MODALI */}
      {isDuplicateModalOpen && createPortal(
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsDuplicateModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-slate-900 border border-rose-500/40 rounded-3xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between shrink-0 bg-slate-900/95">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Olası Tekrar Eden Harcamalar ({duplicateGroups.length})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Aynı gün ve tutarda girilmiş kayıtları tek tıkla silin veya onaylayın
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDuplicateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
              {duplicateGroups.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto" />
                  <p className="text-sm font-bold text-white">Harika! Tekrar eden kayıt kalmadı.</p>
                </div>
              ) : (
                duplicateGroups.map(group => (
                  <div
                    key={group.key}
                    className="p-3 rounded-2xl bg-slate-800/50 border border-rose-500/30 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-700/60">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-white">{formatDateFormatted(group.date)}</span>
                        <span className="text-rose-400 font-black">{formatCurrency(group.amount)}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-bold">
                          {group.items.length} Kayıt
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleIgnoreDuplicateGroup(group.key)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
                        title="Bu kayıtlar gerçekten farklı harcamalarsa uyarıyı kapat"
                      >
                        <CheckCircle className="w-3 h-3" />
                        <span>Sorun Yok</span>
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {group.items.map(item => {
                        const acc = accounts.find(a => a.id === item.accountId);
                        return (
                          <div
                            key={item.id}
                            className="p-2 rounded-xl bg-slate-900/80 border border-slate-700/60 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-slate-100 truncate">
                                {item.title || 'Başlıksız Harcama'}
                              </div>
                              <div className="flex items-center flex-wrap gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                {acc && <span className="text-blue-300">{acc.name}</span>}
                                {item.tags && item.tags.length > 0 && (
                                  <span className="text-teal-400">
                                    {item.tags.map(t => `#${t}`).join(' ')}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsDuplicateModalOpen(false);
                                  setEditingExpense(item);
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                                title="Kaydı Düzenle"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`"${item.title || 'Harcama'}" (${formatCurrency(item.amount)}) kaydını silmek istiyor musunuz?`)) {
                                    deleteExpense(item.id);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-[11px] flex items-center gap-1"
                                title="Fazla kaydı sil"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Sil</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-3.5 border-t border-slate-800 bg-slate-900/95 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsDuplicateModalOpen(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
