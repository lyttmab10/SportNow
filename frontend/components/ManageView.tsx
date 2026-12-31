import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award as AwardIcon,
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDot,
  Database,
  Dumbbell,
  Eye,
  Lock,
  MapPin,
  Pencil,
  RefreshCw,
  Shield,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { TeamsAthletesPanel } from './TeamsAthletesPanel.tsx';
import { TeamBadge } from './TeamBadge.tsx';
import {
  getSetItems,
  getStatusPillStyle,
  inputCls,
  ManageSectionHeader,
  type ManageSection,
  type NoticeState,
} from './manage/manageShared.tsx';
import { ScoringDeskSection } from './manage/ScoringDeskSection.tsx';
import { CompetitionsSection } from './manage/CompetitionsSection.tsx';
import { SportsSection } from './manage/SportsSection.tsx';
import { AwardsSection } from './manage/AwardsSection.tsx';
import { UsersSection } from './manage/UsersSection.tsx';
import {
  ALL_CATEGORIES,
  filterAwardsByCategory,
  filterCompetitionsByCategory,
  filterMatchesByCategory,
  filterTeamsByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from '../lib/categoryScope.ts';
import { useAuth } from '../context/AuthContext.tsx';
import {
  createMatchWithSchedule,
  deleteMatch,
  listAllUsers,
  recalculateTeamStandings,
  seedInitialSportsData,
  updateMatchSchedule,
} from '../../backend/sportsService.ts';
import { getCleanTeamLevelLabel } from '../lib/teamFilter.ts';
import { getTeamMeta } from '../lib/teamMeta.ts';
import { formatThaiDate, formatTodayIso, parseFirestoreErrorMessage } from '../lib/validation.ts';
import {
  CATEGORY_PRESETS,
  MATCH_STATUS_LABELS,
  ROLE_LABELS,
  type AppTab,
  type Award,
  type Competition,
  type Match,
  type MatchStatus,
  type Sport,
  type Team,
  type UserProfile,
} from '../types.ts';

interface ManageViewProps {
  competitions: Competition[];
  sports: Sport[];
  teams: Team[];
  matches: Match[];
  awards: Award[];
  selectedCategory: string;
  onSelectMatch: (match: Match) => void;
  onNavigateTab: (tab: AppTab) => void;
  onDataMutated?: () => Promise<void>;
}

export function ManageView({
  competitions,
  sports,
  teams,
  matches,
  awards,
  selectedCategory,
  onSelectMatch,
  onNavigateTab,
  onDataMutated,
}: ManageViewProps) {
  const { user, profile, role, canManage, canScore, isAdmin, isSuperAdmin, signingIn, loginWithGoogle } = useAuth();
  const [section, setSection] = useState<ManageSection>('matches');
  const [sectionMenuOpen, setSectionMenuOpen] = useState<boolean>(false);
  const sectionMenuRef = useRef<HTMLDivElement | null>(null);
  const [openForm, setOpenForm] = useState<boolean>(false);
  const [matchStatusFilter, setMatchStatusFilter] = useState<'ALL' | MatchStatus>('ALL');
  const [confirmDeleteMatchId, setConfirmDeleteMatchId] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sectionMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (sectionMenuRef.current && !sectionMenuRef.current.contains(e.target as Node)) {
        setSectionMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSectionMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sectionMenuOpen]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(CATEGORY_PRESETS);
    for (const c of competitions) {
      const trimmed = c.categoryType?.trim();
      if (trimmed) set.add(trimmed);
    }
    return Array.from(set);
  }, [competitions]);

  const effectiveCategory = normalizeSelectedCategory(selectedCategory, categoryOptions);
  const compMap = useMemo(() => new Map(competitions.map((c) => [c.id, c])), [competitions]);

  const filteredCompetitions = useMemo(
    () => filterCompetitionsByCategory(competitions, effectiveCategory),
    [competitions, effectiveCategory],
  );
  const filteredTeams = useMemo(
    () => filterTeamsByCategory(teams, competitions, effectiveCategory),
    [teams, competitions, effectiveCategory],
  );
  const categoryMatches = useMemo(
    () => filterMatchesByCategory(matches, effectiveCategory),
    [matches, effectiveCategory],
  );
  const filteredAwards = useMemo(
    () => filterAwardsByCategory(awards, competitions, effectiveCategory),
    [awards, competitions, effectiveCategory],
  );

  const activeCategoryLabel =
    effectiveCategory === ALL_CATEGORIES ? 'ทุกประเภท' : getCleanTeamLevelLabel(effectiveCategory);
  const scopeHeadingLabel = formatScopeHeadingLabel(effectiveCategory);

  const today = formatTodayIso();
  const [matchForm, setMatchForm] = useState({
    competitionId: competitions[0]?.id || '',
    sportId: sports[0]?.id || '',
    roundName: 'รอบแบ่งกลุ่ม',
    matchDate: today,
    startTime: '14:00',
    endTime: '15:30',
    venue: 'สนามกลาง 1',
    refereeId: '',
    teamIds: [] as string[],
  });

  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editScheduleForm, setEditScheduleForm] = useState({
    matchDate: today,
    startTime: '14:00',
    endTime: '15:30',
    venue: '',
    roundName: '',
    refereeId: '',
  });

  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  useEffect(() => {
    const validCompIds = new Set(filteredCompetitions.map((c) => c.id));
    if (
      filteredCompetitions.length > 0 &&
      (!matchForm.competitionId || !validCompIds.has(matchForm.competitionId))
    ) {
      setMatchForm((f) => ({ ...f, competitionId: filteredCompetitions[0].id, teamIds: [] }));
    } else if (filteredCompetitions.length === 0 && matchForm.competitionId) {
      setMatchForm((f) => ({ ...f, competitionId: '', teamIds: [] }));
    }
    if (!matchForm.sportId && sports[0]?.id) {
      setMatchForm((f) => ({ ...f, sportId: sports[0].id }));
    }
  }, [filteredCompetitions, sports, matchForm.competitionId, matchForm.sportId]);

  useEffect(() => {
    if (!isAdmin) return;
    setUsersLoading(true);
    void listAllUsers()
      .then(setUsersList)
      .catch((err) => setNotice({ type: 'error', text: parseFirestoreErrorMessage(err) }))
      .finally(() => setUsersLoading(false));
  }, [isAdmin]);

  const assignableReferees = useMemo(
    () =>
      usersList
        .filter((u) => u.isActive && (u.role === 'REFEREE' || u.role === 'ADMIN'))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'th')),
    [usersList],
  );

  const activeMatchesForScoring = useMemo(
    () => categoryMatches.filter((m) => m.status === 'LIVE' || m.status === 'UPCOMING'),
    [categoryMatches],
  );

  const filteredMatches = useMemo(() => {
    const list =
      matchStatusFilter === 'ALL'
        ? categoryMatches
        : categoryMatches.filter((m) => m.status === matchStatusFilter);
    return [...list].sort((a, b) =>
      `${a.matchDate} ${a.startTime}`.localeCompare(`${b.matchDate} ${b.startTime}`),
    );
  }, [categoryMatches, matchStatusFilter]);

  if (!user) {
    return (
      <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-[#EAE0E1] text-[#94262E] flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#221718]">พื้นที่จัดการระบบและจดคะแนน</h1>
        <p className="text-sm text-[#544346] mt-2 leading-relaxed">
          <span className="block sm:inline">
            <span className="font-semibold text-[#221718] whitespace-nowrap">แอดมิน</span> แก้ไขข้อมูลได้ทั้งหมด
          </span>
          <span className="hidden sm:inline"> · </span>
          <span className="block sm:inline mt-0.5 sm:mt-0">
            <span className="font-semibold text-[#221718] whitespace-nowrap">ผู้นับคะแนน</span> จดคะแนนได้อย่างเดียว
          </span>
        </p>
        <p className="text-xs text-[#665256] mt-1.5">กรุณาเข้าสู่ระบบด้วยบัญชี Google</p>
        <button
          type="button"
          disabled={signingIn}
          onClick={() => void loginWithGoogle()}
          className="mt-6 min-h-[46px] px-7 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          {signingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วยบัญชี Google'}
        </button>
      </div>
    );
  }

  if (!canScore) {
    return (
      <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-[#EAE0E1] text-[#A85A6A] flex items-center justify-center mx-auto mb-4">
          <Shield className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[#221718]">สิทธิ์ปัจจุบัน: {ROLE_LABELS[role]}</h1>
        <p className="text-sm text-[#544346] mt-2 leading-relaxed">
          บัญชี <span className="font-medium text-[#221718]">{user.email}</span> สามารถดูคะแนนสด ตารางแข่งขัน คะแนนรวม และผลรางวัลได้ หากต้องปรับคะแนนหรือดูแลระบบ กรุณาแจ้งแอดมินเพื่อปรับสิทธิ์ให้บัญชีนี้
        </p>
      </div>
    );
  }

  const adminOnlyTabs: {
    id: ManageSection;
    label: string;
    icon: typeof Trophy;
    count?: number;
    show: boolean;
  }[] = [
    { id: 'matches', label: 'แมตช์ & ตาราง', icon: CalendarDays, count: categoryMatches.length, show: canManage },
    { id: 'scoring', label: 'จดคะแนนสด', icon: Trophy, count: activeMatchesForScoring.length, show: isAdmin },
    { id: 'competitions', label: 'ประเภทการแข่ง', icon: Calendar, count: filteredCompetitions.length, show: canManage },
    { id: 'sports', label: 'ชนิดกีฬา', icon: Dumbbell, count: sports.length, show: canManage },
    { id: 'teams', label: 'ทีม & นักกีฬา', icon: Users, count: filteredTeams.length, show: canManage },
    { id: 'awards', label: 'ผลรางวัล', icon: AwardIcon, count: filteredAwards.length, show: canManage },
    { id: 'users', label: 'สิทธิ์ผู้ใช้', icon: Shield, count: usersLoading ? undefined : usersList.length, show: isAdmin },
  ];

  const visibleTabs = adminOnlyTabs.filter((t) => t.show);

  const effectiveSection: ManageSection = isAdmin ? section : 'scoring';

  const clearInlineEdits = () => {
    setEditingMatchId(null);
  };

  const switchSection = (next: ManageSection) => {
    setSection(next);
    setOpenForm(false);
    clearInlineEdits();
    setNotice(null);
  };

  const runAction = async (fn: () => Promise<void>, successText: string, closeForm = false) => {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ type: 'ok', text: successText });
      if (closeForm) setOpenForm(false);
    } catch (err) {
      setNotice({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const teamsForSelectedMatchComp = teams.filter((t) => t.competitionId === matchForm.competitionId);

  const handleToggleMatchTeam = (teamId: string) => {
    setMatchForm((f) => {
      if (f.teamIds.includes(teamId)) {
        return { ...f, teamIds: f.teamIds.filter((id) => id !== teamId) };
      }
      if (f.teamIds.length >= 8) return f;
      return { ...f, teamIds: [...f.teamIds, teamId] };
    });
  };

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
              {isAdmin ? 'จัดการระบบ' : 'จดคะแนน'}
              <span className="ml-2 text-sm sm:text-base font-medium text-[#665256]">
                {isSuperAdmin ? 'ผู้ดูแลสูงสุด' : ROLE_LABELS[role]}
              </span>
            </h1>
            <p className="text-xs sm:text-sm font-medium text-[#5E2B31] mt-0.5 truncate">
              {effectiveSection === 'users'
                ? 'จัดการสิทธิ์ผู้ใช้งานทั้งระบบ'
                : scopeHeadingLabel}
              {!isAdmin && effectiveSection !== 'users' && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-[#D6BFC3]">·</span>
                  <span className="font-normal text-[#665256]">จดและอัปเดตคะแนนการแข่งขันได้เท่านั้น</span>
                </>
              )}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  await seedInitialSportsData(
                    user.uid,
                    profile?.fullName || user.displayName || 'ผู้ดูแลระบบ',
                  );
                  if (onDataMutated) await onDataMutated();
                }, 'อัปเดตข้อมูลตัวอย่างครบทั้ง 3 ระดับเรียบร้อยแล้ว')
              }
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 sm:px-4 rounded-full bg-[#F3ECEC] hover:bg-[#EAE0E1] border border-[#D3C4C6] text-[#762027] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 shrink-0 text-[#94262E]" />
              <span className="sm:hidden">{busy ? 'กำลังอัปเดต...' : 'ข้อมูลตัวอย่าง'}</span>
              <span className="hidden sm:inline">
                {busy ? 'กำลังบันทึกข้อมูลตัวอย่าง...' : 'สร้าง / อัปเดตข้อมูลตัวอย่าง'}
              </span>
            </button>
          )}
        </div>
      </header>

      <div
        className={
          isAdmin
            ? 'grid grid-cols-1 lg:grid-cols-[224px_1fr] gap-5 lg:gap-7 items-start'
            : 'space-y-4'
        }
      >
        {isAdmin && (
          <>
            {(() => {
              const activeTab = visibleTabs.find((t) => t.id === effectiveSection) ?? visibleTabs[0];
              const ActiveIcon = activeTab?.icon ?? CalendarDays;
              return (
                <div ref={sectionMenuRef} className="lg:hidden relative w-full">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={sectionMenuOpen}
                    aria-label="เลือกหัวข้อการจัดการ"
                    onClick={() => setSectionMenuOpen((v) => !v)}
                    className={`w-full min-h-[52px] px-3.5 rounded-2xl border bg-[#F3ECEC] flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      sectionMenuOpen
                        ? 'border-[#94262E] ring-2 ring-[#94262E]/20'
                        : 'border-[#D3C4C6] hover:border-[#BDA8AB]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#E5DADC] text-[#94262E] flex items-center justify-center shrink-0">
                        <ActiveIcon className="w-4 h-4" />
                      </span>
                      <span className="text-left min-w-0">
                        <span className="block text-[11px] font-medium text-[#665256] leading-tight">
                          เมนูจัดการ
                        </span>
                        <span className="block text-sm font-bold text-[#221718] truncate leading-snug">
                          {activeTab?.label}
                        </span>
                      </span>
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      {typeof activeTab?.count === 'number' && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-[#762027] bg-[#E5DADC] px-2 py-0.5 rounded-full">
                          {activeTab.count}
                        </span>
                      )}
                      <ChevronDown
                        className={`w-4 h-4 text-[#762027] transition-transform duration-150 ${
                          sectionMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>

                  {sectionMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="รายการหัวข้อการจัดการ"
                      className="absolute left-0 right-0 mt-2 z-30 bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-1.5 shadow-[0_12px_30px_rgba(35,26,27,0.12)] space-y-0.5"
                    >
                      {visibleTabs.map((t) => {
                        const Icon = t.icon;
                        const active = effectiveSection === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              switchSection(t.id);
                              setSectionMenuOpen(false);
                            }}
                            className={`w-full min-h-[44px] px-3 rounded-xl flex items-center justify-between gap-2.5 text-sm transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#E5DADC] text-[#762027] font-bold'
                                : 'text-[#4A3A3D] hover:bg-[#E8DFDF] hover:text-[#221718] font-medium'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  active ? 'text-[#94262E]' : 'text-[#756266]'
                                }`}
                              />
                              <span className="truncate">{t.label}</span>
                            </span>
                            <span className="inline-flex items-center gap-2 shrink-0">
                              {typeof t.count === 'number' && (
                                <span
                                  className={`font-mono tabular-nums text-xs ${
                                    active ? 'text-[#94262E] font-semibold' : 'text-[#665256]'
                                  }`}
                                >
                                  {t.count}
                                </span>
                              )}
                              {active && <Check className="w-4 h-4 text-[#94262E]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <aside
              aria-label="เมนูจัดการแอดมิน"
              className="hidden lg:flex flex-col gap-1 bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-2 sticky top-20"
            >
              {visibleTabs.map((t) => {
                const Icon = t.icon;
                const active = effectiveSection === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => switchSection(t.id)}
                    className={`w-full flex items-center justify-between gap-2 min-h-[42px] px-3 rounded-xl text-sm transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EAE0E1] text-[#762027] font-semibold'
                        : 'text-[#544346] hover:bg-[#E8DFDF] hover:text-[#221718] font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#94262E]' : 'text-[#756266]'}`} />
                      <span className="truncate">{t.label}</span>
                    </span>
                    {typeof t.count === 'number' && (
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          active ? 'text-[#94262E] font-semibold' : 'text-[#756266]'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </aside>
          </>
        )}

        {/* Main Workspace Panel */}
        <div className="min-w-0 space-y-4">
          {notice && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-medium border flex items-center justify-between gap-3 ${
                notice.type === 'ok'
                  ? 'bg-[#EAE0E1] border-[#C8B7BA] text-[#762027]'
                  : 'bg-[#E8DCDE] border-[#C9AEB2] text-[#762027]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="ปิดข้อความ"
                className="text-current/70 hover:text-current shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. Scoring Desk */}
          {effectiveSection === 'scoring' && (
            <ScoringDeskSection
              categoryMatches={categoryMatches}
              activeCategoryLabel={activeCategoryLabel}
              isAdmin={isAdmin}
              userUid={user.uid}
              userRole={profile?.role ?? role}
              onSelectMatch={onSelectMatch}
            />
          )}

          {/* 2. Matches & Schedule */}
          {effectiveSection === 'matches' && canManage && (
            <div className="space-y-4">
              {<ManageSectionHeader title="แมตช์ & ตารางแข่ง" count={filteredMatches.length} unit="คู่" addLabel="สร้างแมตช์" scopeSuffix={activeCategoryLabel} openForm={openForm} onToggleForm={() => setOpenForm((v) => !v)} />}

              {openForm && (
                <form
                  className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 sm:p-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const comp = competitions.find((c) => c.id === matchForm.competitionId);
                    const sport = sports.find((s) => s.id === matchForm.sportId);
                    const selectedTeams = teams.filter((t) => matchForm.teamIds.includes(t.id));
                    if (!comp || !sport || selectedTeams.length < 1) {
                      setNotice({ type: 'error', text: 'กรุณาเลือกรายการกีฬา และทีมที่เข้าร่วมอย่างน้อย 1 ทีม' });
                      return;
                    }
                    void runAction(
                      async () => {
                        const assignedRef = assignableReferees.find((u) => u.uid === matchForm.refereeId);
                        await createMatchWithSchedule(user.uid, {
                          competition: comp,
                          sport,
                          roundName: matchForm.roundName,
                          matchDate: matchForm.matchDate,
                          startTime: matchForm.startTime,
                          endTime: matchForm.endTime,
                          venue: matchForm.venue,
                          selectedTeams,
                          refereeId: assignedRef ? assignedRef.uid : '',
                          refereeName: assignedRef ? assignedRef.fullName : '',
                        });
                        setMatchForm((f) => ({ ...f, teamIds: [], refereeId: '' }));
                      },
                      'สร้างคู่แข่งขันและตารางเวลาเรียบร้อยแล้ว',
                      true,
                    );
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">รายการแข่งขัน</label>
                      <select
                        required
                        value={matchForm.competitionId}
                        onChange={(e) => setMatchForm((f) => ({ ...f, competitionId: e.target.value, teamIds: [] }))}
                        className={inputCls}
                      >
                        <option value="">เลือกรายการ</option>
                        {filteredCompetitions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {getCleanTeamLevelLabel(c.categoryType)} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชนิดกีฬา</label>
                      <select
                        required
                        value={matchForm.sportId}
                        onChange={(e) => setMatchForm((f) => ({ ...f, sportId: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">เลือกกีฬา</option>
                        {sports.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1.5">
                      เลือกทีมที่ลงแข่ง (เลือกแล้ว {matchForm.teamIds.length}/8)
                    </label>
                    {teamsForSelectedMatchComp.length === 0 ? (
                      <p className="text-xs text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl p-3">
                        ยังไม่มีทีมในรายการนี้ กรุณาไปเพิ่มทีมก่อน
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {teamsForSelectedMatchComp.map((t) => {
                          const selected = matchForm.teamIds.includes(t.id);
                          const meta = getTeamMeta(t.name, t.colorCode);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleToggleMatchTeam(t.id)}
                              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#94262E] text-white border-[#94262E]'
                                  : 'bg-[#F3ECEC] text-[#221718] border-[#C8B7BA] hover:border-[#94262E]/50 hover:bg-[#EAE0E1]'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10"
                                style={{ backgroundColor: t.colorCode }}
                              />
                              {meta.shortName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">รอบการแข่งขัน</label>
                      <input
                        maxLength={100}
                        value={matchForm.roundName}
                        onChange={(e) => setMatchForm((f) => ({ ...f, roundName: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">สนามแข่งขัน</label>
                      <input
                        required
                        maxLength={150}
                        value={matchForm.venue}
                        onChange={(e) => setMatchForm((f) => ({ ...f, venue: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">วันที่</label>
                      <input
                        type="date"
                        required
                        value={matchForm.matchDate}
                        onChange={(e) => setMatchForm((f) => ({ ...f, matchDate: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">เวลาเริ่ม</label>
                      <input
                        type="time"
                        required
                        value={matchForm.startTime}
                        onChange={(e) => setMatchForm((f) => ({ ...f, startTime: e.target.value }))}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">เวลาจบ</label>
                      <input
                        type="time"
                        value={matchForm.endTime}
                        onChange={(e) => setMatchForm((f) => ({ ...f, endTime: e.target.value }))}
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1">
                      ผู้นับคะแนนที่รับผิดชอบ (ไม่บังคับ)
                    </label>
                    <select
                      value={matchForm.refereeId}
                      onChange={(e) => setMatchForm((f) => ({ ...f, refereeId: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="">ไม่ระบุ (กรรมการคนใดก็ได้)</option>
                      {assignableReferees.map((refUser) => (
                        <option key={refUser.uid} value={refUser.uid}>
                          {refUser.fullName} ({ROLE_LABELS[refUser.role]})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setOpenForm(false)}
                      className="min-h-[42px] px-4 rounded-xl border border-[#C8B7BA] text-xs sm:text-sm font-medium text-[#4A3A3D] hover:bg-[#EAE0E1] cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={busy || matchForm.teamIds.length === 0}
                      className="min-h-[42px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs sm:text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      บันทึกแมตช์
                    </button>
                  </div>
                </form>
              )}

              {/* Status quick filter + Admin Recalculate Standings */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5">
                  {([
                    { value: 'ALL', label: 'ทั้งหมด' },
                    { value: 'LIVE', label: 'กำลังแข่ง' },
                    { value: 'UPCOMING', label: 'ยังไม่เริ่ม' },
                    { value: 'FINISHED', label: 'จบแล้ว' },
                  ] as { value: 'ALL' | MatchStatus; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMatchStatusFilter(opt.value)}
                      className={`min-h-[40px] sm:min-h-[38px] px-1.5 sm:px-3.5 rounded-xl text-xs font-semibold text-center whitespace-nowrap transition-colors cursor-pointer ${
                        matchStatusFilter === opt.value
                          ? 'bg-[#94262E] text-white'
                          : 'bg-[#F3ECEC] border border-[#D3C4C6] text-[#4A3A3D] hover:bg-[#EAE0E1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void (async () => {
                        setBusy(true);
                        setNotice(null);
                        try {
                          const updatedCount = await recalculateTeamStandings();
                          setNotice({
                            type: 'ok',
                            text:
                              updatedCount > 0
                                ? `คำนวณคะแนนรวมใหม่เรียบร้อยแล้ว (อัปเดต ${updatedCount} ทีม)`
                                : 'คะแนนรวมทุกทีมตรงกับผลการแข่งขันแล้ว',
                          });
                        } catch (err) {
                          setNotice({ type: 'error', text: parseFirestoreErrorMessage(err) });
                        } finally {
                          setBusy(false);
                        }
                      })();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-semibold text-[#5E2B31] hover:bg-[#EAE0E1] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>คำนวณคะแนนรวมใหม่</span>
                  </button>
                )}
              </div>

              <div className="space-y-3.5">
                {filteredMatches.length === 0 ? (
                  <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-8 text-center text-sm text-[#544346]">
                    ไม่พบรายการแข่งขันใน{activeCategoryLabel}
                  </div>
                ) : (
                  filteredMatches.map((m) => {
                    const setItems = getSetItems(m);
                    const home = m.participants[0];
                    const away = m.participants[1];
                    const homeMeta = home ? getTeamMeta(home.teamName, home.colorCode) : null;
                    const awayMeta = away ? getTeamMeta(away.teamName, away.colorCode) : null;
                    const isTwoTeam = m.participants.length === 2 && home && away && homeMeta && awayMeta;
                    return (
                      <div
                        key={m.id}
                        className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 sm:p-5 shadow-[0_1px_4px_rgba(35,26,27,0.03)] space-y-3.5"
                      >
                        {/* Row 1: Sport & Category + Status Pill */}
                        <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                          <div className="flex items-center gap-1.5 min-w-0 text-[#4A3A3D]">
                            <CircleDot className="w-4 h-4 text-[#665256] shrink-0" />
                            <span className="font-semibold text-[#221718] truncate">{m.sportName}</span>
                            <span aria-hidden="true" className="text-[#C8B5B9]">·</span>
                            <span className="text-[#544346] truncate">{getCleanTeamLevelLabel(m.categoryType)}</span>
                            {m.roundName && (
                              <>
                                <span aria-hidden="true" className="hidden sm:inline text-[#C8B5B9]">·</span>
                                <span className="hidden sm:inline text-[#665256] truncate">{m.roundName}</span>
                              </>
                            )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${getStatusPillStyle(m.status)}`}
                          >
                            {m.status === 'LIVE' && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#94262E] animate-pulse" aria-hidden="true" />
                            )}
                            {MATCH_STATUS_LABELS[m.status]}
                          </span>
                        </div>

                        {/* Row 2: Clean Open Scoreboard */}
                        {isTwoTeam ? (
                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 py-1">
                            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                              <TeamBadge name={home.teamName} colorCode={home.colorCode} size="sm" />
                              <span className="text-[15px] sm:text-base font-bold text-[#221718] truncate">
                                {homeMeta.shortName}
                              </span>
                            </div>

                            <div className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold flex items-center gap-1.5 sm:gap-2 px-1 shrink-0">
                              <span className={home.score > away.score ? 'text-[#94262E]' : 'text-[#221718]'}>
                                {home.score}
                              </span>
                              <span className="text-[#BFAEB1] font-normal text-lg sm:text-xl">-</span>
                              <span className={away.score > home.score ? 'text-[#94262E]' : 'text-[#221718]'}>
                                {away.score}
                              </span>
                            </div>

                            <div className="flex items-center justify-end gap-2 sm:gap-2.5 min-w-0">
                              <span className="text-[15px] sm:text-base font-bold text-[#221718] truncate text-right">
                                {awayMeta.shortName}
                              </span>
                              <TeamBadge name={away.teamName} colorCode={away.colorCode} size="sm" />
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 py-1 text-sm sm:text-[15px] font-bold text-[#221718]">
                            {m.participants.slice(0, 4).map((p) => {
                              const meta = getTeamMeta(p.teamName, p.colorCode);
                              return (
                                <span key={p.teamId} className="inline-flex items-center gap-1.5 min-w-0">
                                  <TeamBadge name={p.teamName} colorCode={p.colorCode} size="sm" />
                                  <span className="truncate">{meta.shortName}</span>
                                  <span className="font-mono tabular-nums text-[#94262E]">{p.score}</span>
                                </span>
                              );
                            })}
                            {m.participants.length > 4 && (
                              <span className="text-xs font-medium text-[#544346]">
                                +{m.participants.length - 4} ทีม
                              </span>
                            )}
                          </div>
                        )}

                        {/* Row 3: Icon Metadata Strip */}
                        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs sm:text-[13px] text-[#544346]">
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-[#665256] shrink-0" />
                            <span className="font-sans">{formatThaiDate(m.matchDate)}</span>
                            <span aria-hidden="true" className="text-[#C8B5B9]">·</span>
                            <span>{m.startTime}{m.endTime ? ` - ${m.endTime}` : ''}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-[#665256] shrink-0" />
                            <span className="truncate">{m.venue}</span>
                          </span>
                        </div>

                        {/* Row 4: Soft Set Score Bar */}
                        {setItems.length > 0 && (
                          <div className="bg-[#E6DCDD] rounded-xl px-3.5 py-2 text-xs sm:text-[13px] flex flex-wrap items-center gap-y-1">
                            <span className="text-[#544346] font-medium mr-2.5">เซต:</span>
                            {setItems.map((item, idx) => (
                              <span
                                key={item}
                                className={`font-mono tabular-nums font-semibold text-[#221718] ${
                                  idx < setItems.length - 1 ? 'border-r border-[#C8B7BA] pr-2.5 mr-2.5' : ''
                                }`}
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Row 5: Action Row (Pill CTA left + Icon-only Edit/Delete right) */}
                        <div className="pt-0.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onSelectMatch(m)}
                            className="min-h-[40px] px-6 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.98] cursor-pointer"
                          >
                            {m.status === 'FINISHED' ? 'ดูผล' : 'ปรับคะแนน'}
                          </button>

                          {canManage && (
                            <div className="flex items-center gap-1 flex-wrap justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteMatchId(null);
                                  setEditingMatchId(editingMatchId === m.id ? null : m.id);
                                  setEditScheduleForm({
                                    matchDate: m.matchDate,
                                    startTime: m.startTime,
                                    endTime: m.endTime,
                                    venue: m.venue,
                                    roundName: m.roundName,
                                    refereeId: m.refereeId || '',
                                  });
                                }}
                                aria-label={`แก้ไขแมตช์ ${m.sportName}`}
                                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                  editingMatchId === m.id
                                    ? 'bg-[#EAE0E1] text-[#762027]'
                                    : 'text-[#5F4C50] hover:text-[#762027] hover:bg-[#EAE0E1]'
                                }`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {isAdmin &&
                                (confirmDeleteMatchId === m.id ? (
                                  <div className="inline-flex items-center gap-1.5 bg-[#F2E0E2] border border-[#D4A7AD] rounded-xl px-2.5 py-1">
                                    <span className="text-[11px] font-medium text-[#762027] whitespace-nowrap">
                                      {m.status === 'FINISHED' ? 'ลบและคืนแต้ม?' : 'ลบแมตช์นี้?'}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        void runAction(async () => {
                                          await deleteMatch(m);
                                          setConfirmDeleteMatchId(null);
                                        }, m.status === 'FINISHED' ? 'ลบแมตช์และคืนคะแนนทีมเรียบร้อยแล้ว' : 'ลบแมตช์เรียบร้อยแล้ว');
                                      }}
                                      className="min-h-[30px] px-2.5 rounded-lg bg-[#94262E] text-white text-[11px] font-semibold hover:bg-[#762027] disabled:opacity-50 cursor-pointer"
                                    >
                                      ยืนยัน
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setConfirmDeleteMatchId(null)}
                                      className="min-h-[30px] px-2 rounded-lg text-[11px] font-medium text-[#4A3A3D] hover:bg-white/60 cursor-pointer"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setEditingMatchId(null);
                                      setConfirmDeleteMatchId(m.id);
                                    }}
                                    aria-label={`ลบแมตช์ ${m.sportName}`}
                                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#5F4C50] hover:text-[#94262E] hover:bg-[#EAE0E1] transition-colors shrink-0 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>

                        {canManage && editingMatchId === m.id && (
                          <form
                            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#D3C4C6]"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void runAction(async () => {
                                const assignedRef = assignableReferees.find((u) => u.uid === editScheduleForm.refereeId);
                                await updateMatchSchedule(m.id, {
                                  matchDate: editScheduleForm.matchDate,
                                  startTime: editScheduleForm.startTime,
                                  endTime: editScheduleForm.endTime,
                                  venue: editScheduleForm.venue,
                                  roundName: editScheduleForm.roundName,
                                  refereeId: assignedRef ? assignedRef.uid : '',
                                  refereeName: assignedRef ? assignedRef.fullName : '',
                                });
                                setEditingMatchId(null);
                              }, 'อัปเดตข้อมูลแมตช์เรียบร้อยแล้ว');
                            }}
                          >
                            <input
                              maxLength={100}
                              value={editScheduleForm.roundName}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, roundName: e.target.value }))}
                              placeholder="รอบการแข่งขัน"
                              className="min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs text-[#221718]"
                            />
                            <input
                              required
                              maxLength={150}
                              value={editScheduleForm.venue}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, venue: e.target.value }))}
                              placeholder="สนามแข่งขัน"
                              className="min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs text-[#221718] sm:col-span-2"
                            />
                            <input
                              type="date"
                              required
                              value={editScheduleForm.matchDate}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, matchDate: e.target.value }))}
                              className="min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs text-[#221718]"
                            />
                            <input
                              type="time"
                              required
                              value={editScheduleForm.startTime}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, startTime: e.target.value }))}
                              className="min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs font-mono text-[#221718]"
                            />
                            <input
                              type="time"
                              value={editScheduleForm.endTime}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, endTime: e.target.value }))}
                              className="min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs font-mono text-[#221718]"
                            />
                            <select
                              value={editScheduleForm.refereeId}
                              onChange={(e) => setEditScheduleForm((f) => ({ ...f, refereeId: e.target.value }))}
                              aria-label="ผู้นับคะแนนที่รับผิดชอบ"
                              className="sm:col-span-3 min-h-[42px] px-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-xs text-[#221718]"
                            >
                              <option value="">ไม่ระบุผู้นับคะแนน (กรรมการคนใดก็ได้)</option>
                              {assignableReferees.map((refUser) => (
                                <option key={refUser.uid} value={refUser.uid}>
                                  {refUser.fullName} ({ROLE_LABELS[refUser.role]})
                                </option>
                              ))}
                            </select>
                            <div className="sm:col-span-3 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMatchId(null)}
                                className="min-h-[40px] px-4 rounded-lg border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D] hover:bg-[#EAE0E1]"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                disabled={busy}
                                className="min-h-[40px] px-5 rounded-lg bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
                              >
                                บันทึกการแก้ไข
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 3. Competitions CRUD */}
          {effectiveSection === 'competitions' && canManage && (
            <CompetitionsSection
              uid={user.uid}
              isAdmin={isAdmin}
              busy={busy}
              openForm={openForm}
              setOpenForm={setOpenForm}
              effectiveCategory={effectiveCategory}
              activeCategoryLabel={activeCategoryLabel}
              categoryOptions={categoryOptions}
              filteredCompetitions={filteredCompetitions}
              runAction={async (fn, msg, close) => {
                await runAction(async () => {
                  await fn();
                  if (onDataMutated) await onDataMutated();
                }, msg, close);
              }}
            />
          )}

          {/* 4. Sports CRUD */}
          {effectiveSection === 'sports' && canManage && (
            <SportsSection
              uid={user.uid}
              isAdmin={isAdmin}
              busy={busy}
              openForm={openForm}
              setOpenForm={setOpenForm}
              sports={sports}
              runAction={async (fn, msg, close) => {
                await runAction(async () => {
                  await fn();
                  if (onDataMutated) await onDataMutated();
                }, msg, close);
              }}
            />
          )}

          {/* 5. Teams & Athletes */}
          {effectiveSection === 'teams' && canManage && (
            <TeamsAthletesPanel
              uid={user.uid}
              isAdmin={isAdmin}
              competitions={filteredCompetitions}
              teams={filteredTeams}
              sports={sports}
              onNotice={setNotice}
            />
          )}

          {/* 6. Awards CRUD */}
          {effectiveSection === 'awards' && canManage && (
            <AwardsSection
              uid={user.uid}
              canManage={canManage}
              isAdmin={isAdmin}
              busy={busy}
              openForm={openForm}
              setOpenForm={setOpenForm}
              activeCategoryLabel={activeCategoryLabel}
              competitions={competitions}
              filteredCompetitions={filteredCompetitions}
              sports={sports}
              teams={teams}
              filteredAwards={filteredAwards}
              compMap={compMap}
              runAction={async (fn, msg, close) => {
                await runAction(async () => {
                  await fn();
                  if (onDataMutated) await onDataMutated();
                }, msg, close);
              }}
            />
          )}

          {/* 7. Admin User Role Management */}
          {effectiveSection === 'users' && isAdmin && (
            <UsersSection
              currentUserUid={user.uid}
              isSuperAdmin={isSuperAdmin}
              busy={busy}
              usersList={usersList}
              usersLoading={usersLoading}
              setUsersList={setUsersList}
              runAction={runAction}
            />
          )}
        </div>
      </div>
    </div>
  );
}
