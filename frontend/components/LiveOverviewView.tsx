import { useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronRight, SlidersHorizontal } from 'lucide-react';
import {
  CATEGORY_PRESETS,
  getCategoryShortScope,
  type AppTab,
  type Award,
  type Competition,
  type Match,
  type Team,
} from '../types.ts';
import { MatchCard } from './MatchCard.tsx';
import { TeamBadge } from './TeamBadge.tsx';
import { getCategoryFilterLabel } from './CategoryFilterBar.tsx';
import {
  ALL_CATEGORIES,
  filterMatchesByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from '../lib/categoryScope.ts';
import { getTeamMeta } from '../lib/teamMeta.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { seedInitialSportsData } from '../../backend/sportsService.ts';
import { parseFirestoreErrorMessage } from '../lib/validation.ts';

interface LiveOverviewViewProps {
  competitions: Competition[];
  teams: Team[];
  matches: Match[];
  awards: Award[];
  loading: boolean;
  selectedCategory: string;
  onSelectMatch: (match: Match) => void;
  onNavigateTab: (tab: AppTab) => void;
  onDataMutated?: () => Promise<void>;
}

type FeedTab = 'live' | 'upcoming' | 'finished';

export function LiveOverviewView({
  competitions,
  teams,
  matches,
  awards: _awards,
  loading,
  selectedCategory,
  onSelectMatch,
  onNavigateTab,
  onDataMutated,
}: LiveOverviewViewProps) {
  const { user, profile, isAdmin, canScore, loginWithGoogle } = useAuth();
  const [feedTab, setFeedTab] = useState<FeedTab>('live');
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  const compMap = useMemo(
    () => new Map(competitions.map((c) => [c.id, c])),
    [competitions],
  );

  const effectiveCategory = normalizeSelectedCategory(selectedCategory);

  const filteredMatches = useMemo(
    () => filterMatchesByCategory(matches, effectiveCategory),
    [matches, effectiveCategory],
  );

  const liveFiltered = useMemo(
    () => filteredMatches.filter((m) => m.status === 'LIVE'),
    [filteredMatches],
  );
  const upcomingFiltered = useMemo(
    () =>
      filteredMatches
        .filter((m) => m.status === 'UPCOMING')
        .sort((a, b) => `${a.matchDate} ${a.startTime}`.localeCompare(`${b.matchDate} ${b.startTime}`)),
    [filteredMatches],
  );
  const finishedFiltered = useMemo(
    () => filteredMatches.filter((m) => m.status === 'FINISHED'),
    [filteredMatches],
  );

  const topTwoTeams = useMemo(() => {
    if (effectiveCategory === 'ทั้งหมด') return [];
    const pool = teams.filter(
      (t) => compMap.get(t.competitionId)?.categoryType === effectiveCategory,
    );
    return [...pool]
      .sort((a, b) => b.totalPoints - a.totalPoints || b.wins - a.wins)
      .slice(0, 2);
  }, [teams, compMap, effectiveCategory]);

  const effectiveFeedTab: FeedTab =
    feedTab === 'live' && liveFiltered.length === 0 && !loading
      ? upcomingFiltered.length > 0
        ? 'upcoming'
        : 'finished'
      : feedTab;

  const activeMatches =
    effectiveFeedTab === 'live'
      ? liveFiltered
      : effectiveFeedTab === 'upcoming'
        ? upcomingFiltered
        : finishedFiltered;

  // Group by category when viewing "ทั้งหมด" so school/university/inter-uni never mix confusingly
  const groupedMatches = useMemo(() => {
    if (effectiveCategory !== 'ทั้งหมด') {
      return [{ category: effectiveCategory, items: activeMatches }];
    }
    const groups: { category: string; items: Match[] }[] = [];
    for (const cat of CATEGORY_PRESETS) {
      const items = activeMatches.filter((m) => m.categoryType === cat);
      if (items.length > 0) groups.push({ category: cat, items });
    }
    const others = activeMatches.filter(
      (m) => !(CATEGORY_PRESETS as readonly string[]).includes(m.categoryType),
    );
    if (others.length > 0) groups.push({ category: 'รายการอื่น ๆ', items: others });
    return groups;
  }, [activeMatches, effectiveCategory]);

  const handleSeed = async () => {
    if (!user) return;
    setSeeding(true);
    setSeedMessage(null);
    try {
      const didSeed = await seedInitialSportsData(
        user.uid,
        profile?.fullName || user.displayName || 'ผู้ดูแลระบบ',
      );
      if (didSeed && onDataMutated) {
        await onDataMutated();
      }
      setSeedMessage(
        didSeed
          ? 'สร้างข้อมูลตัวอย่างครบทั้ง 3 ระดับ (ภายในโรงเรียน, ภายในมหาลัย, ระหว่างมหาลัย) เรียบร้อยแล้ว'
          : 'มีข้อมูลตัวอย่างอยู่ในระบบแล้ว',
      );
    } catch (err) {
      setSeedMessage(parseFirestoreErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const showEmptyWorkspace = !loading && competitions.length === 0 && matches.length === 0;

  if (showEmptyWorkspace) {
    return (
      <section className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-3xl p-6 sm:p-10 text-center max-w-lg mx-auto my-6">
        <h1 className="text-lg font-bold text-[#221718] mb-2">
          ยังไม่มีข้อมูลการแข่งขันในระบบ
        </h1>
        <p className="text-sm text-[#544346] leading-relaxed">
          {isAdmin
            ? 'สามารถสร้างข้อมูลตัวอย่างครบทั้ง 3 ระดับได้ทันที'
            : 'ผู้ดูแลระบบยังไม่ได้เพิ่มรายการแข่งขัน หากคุณเป็นเจ้าหน้าที่ กรุณาเข้าสู่ระบบเพื่อเริ่มตั้งค่า'}
        </p>
        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          {isAdmin ? (
            <>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="min-h-[44px] px-5 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {seeding ? 'กำลังสร้างข้อมูล...' : 'สร้างข้อมูลตัวอย่างเริ่มต้น'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('manage')}
                className="min-h-[44px] px-5 rounded-full border border-[#C8B7BA] text-[#762027] hover:bg-[#E5DADC] text-sm font-medium cursor-pointer"
              >
                ไปหน้าจัดการ
              </button>
            </>
          ) : !user ? (
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              className="min-h-[44px] px-5 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-sm font-semibold cursor-pointer"
            >
              เข้าสู่ระบบสำหรับเจ้าหน้าที่
            </button>
          ) : null}
        </div>
        {seedMessage && (
          <p className="text-sm text-[#753E48] mt-4 font-medium">{seedMessage}</p>
        )}
      </section>
    );
  }

  const scopeLabel = formatScopeHeadingLabel(effectiveCategory);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Minimal Borderless Header — locked to the category selected on Home */}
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
              ผลสด
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#5E2B31] mt-0.5 truncate">
              {scopeLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('standings')}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#762027] hover:text-[#94262E] whitespace-nowrap shrink-0 pb-0.5 cursor-pointer"
          >
            คะแนนรวม
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2. Clean 3-Tab Status Switcher */}
      <div
        role="tablist"
        aria-label="เลือกแสดงรายการแข่งขัน"
        className="grid grid-cols-3 p-1 bg-[#DDD2D3] rounded-2xl"
      >
        {([
          { id: 'live' as const, label: `กำลังแข่ง (${liveFiltered.length})` },
          { id: 'upcoming' as const, label: `รอแข่ง (${upcomingFiltered.length})` },
          { id: 'finished' as const, label: `จบแล้ว (${finishedFiltered.length})` },
        ]).map((tab) => {
          const active = effectiveFeedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFeedTab(tab.id)}
              className={`min-h-[42px] px-2 rounded-xl text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[#F3ECEC] text-[#762027] font-bold shadow-[0_1px_3px_rgba(35,26,27,0.08)]'
                  : 'text-[#544346] font-medium hover:text-[#762027]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3. Match Cards List (grouped cleanly when viewing ทั้งหมด) */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-40 bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : activeMatches.length === 0 ? (
        <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center space-y-2">
          <CalendarDays className="w-8 h-8 text-[#D8C2C6] mx-auto" />
          <p className="text-sm font-medium text-[#221718]">
            {effectiveFeedTab === 'live'
              ? 'ยังไม่มีคู่ที่กำลังแข่งขันในขณะนี้'
              : effectiveFeedTab === 'upcoming'
                ? 'ไม่มีคู่แข่งขันที่รอเริ่ม'
                : 'ยังไม่มีผลการแข่งขันที่จบแล้ว'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedMatches.map((group) => (
            <section key={group.category} className="space-y-2.5">
              {effectiveCategory === ALL_CATEGORIES && (
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="text-sm font-bold text-[#221718]">
                    {getCategoryShortScope(group.category)}
                    <span className="ml-1.5 font-normal text-[#665256]">
                      · {getCategoryFilterLabel(group.category)}
                    </span>
                  </h2>
                  <span className="text-xs tabular-nums text-[#665256]">
                    {group.items.length} คู่
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {group.items.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    onSelect={onSelectMatch}
                    showDate={effectiveFeedTab !== 'live'}
                    canScoreCue={canScore}
                  />
                ))}
              </div>
            </section>
          ))}

          {effectiveFeedTab === 'upcoming' && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('schedule')}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-full bg-[#F3ECEC] border border-[#C8B7BA] text-xs font-semibold text-[#762027] hover:bg-[#E5DADC] cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                ดูตารางแข่งทั้งหมด
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. Quiet Single-Row Leader Link below matches (never blocks live scores) */}
      {!loading && effectiveCategory !== 'ทั้งหมด' && topTwoTeams.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigateTab('standings')}
          className="w-full bg-[#F3ECEC] border border-[#D3C4C6] hover:border-[#BDA8AB] rounded-2xl px-4 py-3.5 text-left transition-colors cursor-pointer space-y-2 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3"
        >
          <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-4 min-w-0">
            <span className="text-xs font-semibold text-[#665256] whitespace-nowrap shrink-0">
              ผู้นำคะแนนรวม
            </span>
            <span className="inline-flex sm:hidden items-center gap-0.5 text-xs font-semibold text-[#762027] whitespace-nowrap shrink-0">
              ดูทั้งหมด
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
            <div className="hidden sm:flex items-center gap-4 min-w-0 text-sm">
              {topTwoTeams.map((team, idx) => {
                const meta = getTeamMeta(team.name, team.colorCode);
                return (
                  <span key={team.id} className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-[#762027] tabular-nums">
                      {idx + 1}.
                    </span>
                    <TeamBadge name={team.name} colorCode={team.colorCode} size="sm" />
                    <span className="font-bold text-[#221718] truncate">{meta.shortName}</span>
                    <span className="font-mono tabular-nums font-bold text-[#94262E]">
                      {team.totalPoints}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:hidden text-xs">
            {topTwoTeams.map((team, idx) => {
              const meta = getTeamMeta(team.name, team.colorCode);
              return (
                <span key={team.id} className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-[#762027] tabular-nums shrink-0">
                    {idx + 1}.
                  </span>
                  <TeamBadge name={team.name} colorCode={team.colorCode} size="sm" />
                  <span className="font-bold text-[#221718] truncate">{meta.shortName}</span>
                  <span className="font-mono tabular-nums font-bold text-[#94262E] shrink-0">
                    {team.totalPoints}
                  </span>
                </span>
              );
            })}
          </div>

          <span className="hidden sm:inline-flex items-center gap-0.5 text-xs font-semibold text-[#762027] whitespace-nowrap shrink-0">
            ดูทั้งหมด
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}
    </div>
  );
}
