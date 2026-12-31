import { useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronDown, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import type { AppTab, Competition, Match, MatchStatus, Sport } from '../types.ts';
import {
  filterMatchesByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from '../lib/categoryScope.ts';
import { formatThaiDate, formatTodayIso } from '../lib/validation.ts';
import { MatchCard } from './MatchCard.tsx';
import { useAuth } from '../context/AuthContext.tsx';

interface ScheduleViewProps {
  competitions: Competition[];
  sports: Sport[];
  matches: Match[];
  selectedCategory: string;
  onSelectMatch: (match: Match) => void;
  onNavigateTab: (tab: AppTab) => void;
}

const QUICK_STATUS_OPTIONS: { value: 'ALL' | MatchStatus; label: string }[] = [
  { value: 'ALL', label: 'ทั้งหมด' },
  { value: 'LIVE', label: 'กำลังแข่ง' },
  { value: 'UPCOMING', label: 'ยังไม่เริ่ม' },
  { value: 'FINISHED', label: 'จบแล้ว' },
];

export function ScheduleView({
  competitions: _competitions,
  sports,
  matches,
  selectedCategory,
  onSelectMatch,
  onNavigateTab,
}: ScheduleViewProps) {
  const { canScore } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'ALL' | MatchStatus>('ALL');
  const [sportFilter, setSportFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [keyword, setKeyword] = useState('');
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const todayIso = useMemo(() => formatTodayIso(), []);
  const effectiveCategory = normalizeSelectedCategory(selectedCategory);

  const categoryMatches = useMemo(
    () => filterMatchesByCategory(matches, effectiveCategory),
    [matches, effectiveCategory],
  );

  const uniqueDates = useMemo(
    () => Array.from(new Set(categoryMatches.map((m) => m.matchDate))).sort(),
    [categoryMatches],
  );

  const secondaryFilterCount =
    (sportFilter !== 'ALL' ? 1 : 0) +
    (dateFilter !== 'ALL' ? 1 : 0);

  const hasActiveFilter =
    secondaryFilterCount > 0 || statusFilter !== 'ALL' || keyword.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('ALL');
    setSportFilter('ALL');
    setDateFilter('ALL');
    setKeyword('');
  };

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return categoryMatches
      .filter((m) => {
        if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
        if (sportFilter !== 'ALL' && m.sportId !== sportFilter) return false;
        if (dateFilter !== 'ALL' && m.matchDate !== dateFilter) return false;
        if (q) {
          const hay = [
            m.sportName,
            m.competitionName,
            m.venue,
            m.roundName,
            ...m.participants.map((p) => p.teamName),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => `${a.matchDate} ${a.startTime}`.localeCompare(`${b.matchDate} ${b.startTime}`));
  }, [categoryMatches, statusFilter, sportFilter, dateFilter, keyword]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of filtered) {
      const list = map.get(m.matchDate) || [];
      list.push(m);
      map.set(m.matchDate, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const scopeLabel = formatScopeHeadingLabel(effectiveCategory);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Minimal Header — locked to the category selected on Home */}
      <header className="space-y-1.5">
        <button
          type="button"
          onClick={() => onNavigateTab('home')}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#665256] hover:text-[#762027] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          หน้าแรก (เปลี่ยนระดับ)
        </button>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#221718] leading-tight">
              ตารางการแข่งขัน
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#5E2B31] mt-0.5 truncate">
              {scopeLabel}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#544346] font-semibold whitespace-nowrap pb-0.5">
            พบ {filtered.length} คู่
          </span>
        </div>
      </header>

      {/* Compact Mobile-First Controls (no bulky multi-row walls) */}
      <div className="space-y-3">
        {/* Row 1: Search + Filter Drawer Toggle (mobile) */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A8868C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="ค้นหาทีม กีฬา หรือสนาม..."
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#F3ECEC] border border-[#C8B7BA] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            className={`sm:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              showMoreFilters || secondaryFilterCount > 0
                ? 'bg-[#EAE0E1] border-[#94262E] text-[#762027]'
                : 'bg-[#F3ECEC] border-[#C8B7BA] text-[#4A3A3D]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>กรอง</span>
            {secondaryFilterCount > 0 && (
              <span className="font-mono tabular-nums text-[11px] bg-[#94262E] text-white rounded px-1.5 py-0.5 leading-none">
                {secondaryFilterCount}
              </span>
            )}
          </button>
          <div className="hidden sm:block relative w-48">
            <select
              value={sportFilter}
              onChange={(e) => setSportFilter(e.target.value)}
              aria-label="กรองตามชนิดกีฬา"
              className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl border border-[#C8B7BA] text-sm font-medium text-[#221718] bg-[#F3ECEC] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 cursor-pointer"
            >
              <option value="ALL">ทุกชนิดกีฬา</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Row 2: One-tap status bar (all 4 visible on mobile without scrolling) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 flex-1 sm:flex-none">
            {QUICK_STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`min-h-[42px] sm:min-h-[38px] px-1.5 sm:px-3.5 rounded-xl text-xs font-semibold text-center whitespace-nowrap transition-colors active:scale-[0.98] ${
                    active
                      ? 'bg-[#94262E] text-white'
                      : 'bg-[#F3ECEC] border border-[#D3C4C6] text-[#4A3A3D] hover:border-[#BEA9AC]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="self-end sm:self-auto inline-flex items-center gap-1 min-h-[36px] sm:min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#762027] whitespace-nowrap shrink-0 hover:bg-[#E5DADC] sm:ml-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ล้างตัวกรอง
            </button>
          )}
        </div>

        {(showMoreFilters || uniqueDates.length > 0) && (
          <div
            className={`${
              showMoreFilters ? 'block' : 'hidden'
            } ${uniqueDates.length > 0 ? 'sm:block' : 'sm:hidden'} bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-3.5 sm:px-4 sm:py-3 space-y-3 sm:space-y-2.5`}
          >
            <div className="grid grid-cols-1 gap-2.5 sm:hidden">
              <div className="relative">
                <select
                  value={sportFilter}
                  onChange={(e) => setSportFilter(e.target.value)}
                  aria-label="กรองตามชนิดกีฬา"
                  className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl border border-[#C8B7BA] text-base text-[#221718] bg-[#F3ECEC] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
                >
                  <option value="ALL">ทุกชนิดกีฬา</option>
                  {sports.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {uniqueDates.length > 0 && (
                <div className="relative">
                  <select
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    aria-label="กรองตามวันที่"
                    className="w-full min-h-[44px] pl-3.5 pr-9 rounded-xl border border-[#C8B7BA] text-base text-[#221718] bg-[#F3ECEC] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
                  >
                    <option value="ALL">ทุกวันแข่งขัน</option>
                    {uniqueDates.map((d) => (
                      <option key={d} value={d}>
                        {d === todayIso ? `วันนี้ · ${formatThaiDate(d)}` : formatThaiDate(d)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}
            </div>

            {uniqueDates.length > 0 && (
              <div className="hidden sm:flex sm:flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDateFilter('ALL')}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    dateFilter === 'ALL' ? 'bg-[#94262E] text-white' : 'text-[#4A3A3D] hover:bg-[#EAE0E1]'
                  }`}
                >
                  ทุกวัน
                </button>
                {uniqueDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDateFilter(d)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      dateFilter === d ? 'bg-[#94262E] text-white' : 'text-[#4A3A3D] hover:bg-[#EAE0E1]'
                    }`}
                  >
                    {d === todayIso ? `วันนี้ · ${formatThaiDate(d)}` : formatThaiDate(d)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Grouped Schedule List */}
      {groupedByDate.length === 0 ? (
        <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-8 sm:p-10 text-center">
          <CalendarDays className="w-8 h-8 text-[#D8C2C6] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#221718]">ไม่พบตารางการแข่งขันที่ตรงกับเงื่อนไข</p>
          <p className="text-xs text-[#544346] mt-1">ลองปรับตัวกรองหรือคำค้นหาใหม่อีกครั้ง</p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#94262E] text-white text-xs font-semibold hover:bg-[#762027]"
            >
              แสดงแมตช์ทั้งหมด
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([date, list]) => (
            <section key={date}>
              <h2 className="text-sm font-bold text-[#762027] pb-2 mb-3.5 border-b border-[#D3C4C6] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#94262E]" />
                  <span>{date === todayIso ? `วันนี้ · ${formatThaiDate(date)}` : formatThaiDate(date)}</span>
                </span>
                <span className="font-mono tabular-nums text-xs text-[#544346] font-medium">
                  {list.length} คู่
                </span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                {list.map((m) => (
                  <MatchCard key={m.id} match={m} onSelect={onSelectMatch} canScoreCue={canScore} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
