import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, Trophy, Users, X } from 'lucide-react';
import { listTeamAthletes } from '../../backend/sportsService.ts';
import { getTeamMeta } from '../lib/teamMeta.ts';
import { TeamBadge } from './TeamBadge.tsx';
import {
  ALL_CATEGORIES,
  filterCompetitionsByCategory,
  filterTeamsByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from '../lib/categoryScope.ts';
import {
  getCategoryShortScope,
  type AppTab,
  type Competition,
  type Match,
  type Team,
  type TeamAthlete,
} from '../types.ts';

interface StandingsViewProps {
  competitions: Competition[];
  teams: Team[];
  matches: Match[];
  selectedCategory: string;
  onSelectMatch?: (match: Match) => void;
  onNavigateTab: (tab: AppTab) => void;
}

type TeamModalTab = 'points' | 'roster';

export function StandingsView({
  competitions,
  teams,
  matches,
  selectedCategory,
  onSelectMatch,
  onNavigateTab,
}: StandingsViewProps) {
  const [activeCompId, setActiveCompId] = useState<string>('ALL');
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [modalTab, setModalTab] = useState<TeamModalTab>('points');
  const [showLosses, setShowLosses] = useState<boolean>(false);
  const [roster, setRoster] = useState<TeamAthlete[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);

  const compMap = useMemo(() => {
    const map = new Map<string, Competition>();
    for (const c of competitions) map.set(c.id, c);
    return map;
  }, [competitions]);

  const effectiveCategory = normalizeSelectedCategory(selectedCategory);

  useEffect(() => {
    setActiveCompId('ALL');
  }, [effectiveCategory]);

  const visibleComps = useMemo(
    () => filterCompetitionsByCategory(competitions, effectiveCategory),
    [competitions, effectiveCategory],
  );

  const scopedTeams = useMemo(
    () => filterTeamsByCategory(teams, competitions, effectiveCategory),
    [teams, competitions, effectiveCategory],
  );

  const rankedEntries = useMemo(() => {
    const sorted = scopedTeams
      .filter((t) => activeCompId === 'ALL' || t.competitionId === activeCompId)
      .sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return a.name.localeCompare(b.name, 'th');
      });

    // Standard competition ranking (e.g. 1, 2, 2, 2, 5) so ties are crystal clear
    const keyCount = new Map<string, number>();
    for (const t of sorted) {
      const key = `${t.totalPoints}:${t.wins}`;
      keyCount.set(key, (keyCount.get(key) || 0) + 1);
    }

    let currentRank = 1;
    return sorted.map((team, idx) => {
      if (idx > 0) {
        const prev = sorted[idx - 1];
        if (team.totalPoints !== prev.totalPoints || team.wins !== prev.wins) {
          currentRank = idx + 1;
        }
      }
      const key = `${team.totalPoints}:${team.wins}`;
      return {
        team,
        rank: currentRank,
        isTied: (keyCount.get(key) || 0) > 1,
      };
    });
  }, [scopedTeams, activeCompId]);

  const showCategorySub = effectiveCategory === ALL_CATEGORIES;

  const handleOpenTeam = async (team: Team) => {
    setSelectedTeam(team);
    setModalTab('points');
    setShowLosses(false);
    setRosterLoading(true);
    try {
      const items = await listTeamAthletes(team.id);
      setRoster(items);
    } catch {
      setRoster([]);
    } finally {
      setRosterLoading(false);
    }
  };

  const selectedTeamMatchHistory = useMemo(() => {
    if (!selectedTeam) return { scoring: [], losses: [] };
    const entries = matches
      .filter((m) => m.status === 'FINISHED')
      .map((m) => {
        const me = m.participants.find((p) => p.teamId === selectedTeam.id);
        if (!me) return null;
        const opponents = m.participants.filter((p) => p.teamId !== selectedTeam.id);
        let detail = '';
        if (m.participants.length === 2 && opponents.length === 1) {
          const opp = opponents[0];
          const oppShort = getTeamMeta(opp.teamName, opp.colorCode).shortName;
          const verb =
            me.result === 'WIN' ? 'ชนะ' : me.result === 'DRAW' ? 'เสมอ' : me.result === 'LOSE' ? 'แพ้' : 'พบ';
          detail = `${verb} ${oppShort} (${me.score}-${opp.score})`;
        } else if (me.result === 'WIN') {
          detail = m.scoreType === 'TIME' ? `ชนะ · ${me.score} ${m.sportUnit}` : 'ชนะเลิศ';
        } else if (me.result === 'DRAW') {
          detail = 'เสมอ';
        } else if (me.result === 'LOSE') {
          detail = m.scoreType === 'TIME' ? `แพ้ · ${me.score} ${m.sportUnit}` : `แพ้ (${me.score} ${m.sportUnit})`;
        } else {
          detail = `ได้คะแนน (${me.score} ${m.sportUnit})`;
        }
        return {
          id: m.id,
          match: m,
          sportName: m.sportName,
          roundName: m.roundName,
          matchDate: m.matchDate,
          pointsEarned: me.pointsEarned,
          isWin: me.result === 'WIN',
          isLoss: me.result === 'LOSE' && me.pointsEarned <= 0,
          detail,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const scoring = entries
      .filter((x) => x.pointsEarned > 0 || x.isWin || x.match.participants.find((p) => p.teamId === selectedTeam.id)?.result === 'DRAW')
      .sort((a, b) => {
        if (b.pointsEarned !== a.pointsEarned) return b.pointsEarned - a.pointsEarned;
        return (b.matchDate || '').localeCompare(a.matchDate || '');
      });

    const losses = entries
      .filter((x) => x.isLoss)
      .sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || ''));

    return { scoring, losses };
  }, [matches, selectedTeam]);

  const selectedTeamScoreSources = selectedTeamMatchHistory.scoring;
  const displayedSources = showLosses
    ? [...selectedTeamMatchHistory.scoring, ...selectedTeamMatchHistory.losses]
    : selectedTeamMatchHistory.scoring;

  useEffect(() => {
    if (!selectedTeam) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedTeam]);

  const selectedMeta = selectedTeam ? getTeamMeta(selectedTeam.name, selectedTeam.colorCode) : null;

  const scopeLabel = formatScopeHeadingLabel(effectiveCategory);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Unified Minimal Header — locked to the category selected on Home */}
      <header className="space-y-2">
        <button
          type="button"
          onClick={() => onNavigateTab('home')}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#665256] hover:text-[#762027] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          หน้าแรก (เปลี่ยนระดับ)
        </button>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#221718] leading-tight">
              คะแนนรวม
            </h1>
            <p className="text-xs sm:text-sm text-[#5E2B31] font-medium mt-0.5 truncate">
              {scopeLabel}
              <span aria-hidden="true" className="mx-1.5 text-[#D6BFC3]">·</span>
              <span className="font-normal text-[#665256]">ชนะ 3 แต้ม · เสมอ 1 แต้ม · แพ้ 0 แต้ม</span>
            </p>
          </div>

          {visibleComps.length > 1 && (
            <div className="relative w-full sm:w-64 shrink-0">
              <select
                value={activeCompId}
                onChange={(e) => setActiveCompId(e.target.value)}
                aria-label="เลือกรายการแข่งขัน"
                className="w-full min-h-[40px] pl-4 pr-10 rounded-full border border-[#D3C4C6] text-xs font-semibold text-[#221718] bg-[#F3ECEC] hover:bg-[#EAE0E1] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 cursor-pointer"
              >
                <option value="ALL">ทุกรายการในระดับนี้</option>
                {visibleComps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#762027] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>
      </header>

      {/* Standings List (Cards on Mobile, Clean Table on Desktop) */}
      {rankedEntries.length === 0 ? (
        <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center">
          <Trophy className="w-8 h-8 text-[#D8C2C6] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#221718]">ยังไม่มีข้อมูลทีมในรายการที่เลือก</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1 text-xs text-[#544346]">
            <span>แตะทีมเพื่อดูที่มาคะแนนและรายชื่อ</span>
            <span className="font-mono tabular-nums">{rankedEntries.length} ทีม</span>
          </div>

          {/* Mobile: Easy-to-scan individual cards with full Thai labels */}
          <div className="sm:hidden space-y-2.5">
            {rankedEntries.map(({ team, rank, isTied }) => {
              const comp = compMap.get(team.competitionId);
              const meta = getTeamMeta(team.name, team.colorCode);
              const played = team.wins + team.draws + team.losses;
              const rankCls =
                rank === 1
                  ? 'bg-[#94262E] text-white'
                  : rank === 2
                    ? 'bg-[#DECED0] text-[#762027]'
                    : rank === 3
                      ? 'bg-[#EAE0E1] text-[#5E2B31] border border-[#C8B7BA]'
                      : 'bg-[#E6DCDD] text-[#544346]';
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => void handleOpenTeam(team)}
                  className="w-full text-left bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 shadow-[0_1px_4px_rgba(35,26,27,0.03)] active:bg-[#EAE0E1] transition-colors space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex flex-col items-center shrink-0 w-9">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono tabular-nums text-sm font-extrabold ${rankCls}`}
                        >
                          {rank}
                        </span>
                        {isTied && (
                          <span className="text-[10px] font-medium text-[#5E2B31] mt-0.5 leading-none">
                            ร่วม
                          </span>
                        )}
                      </div>

                      <TeamBadge name={team.name} colorCode={team.colorCode} size="md" />

                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-[#221718] truncate">
                          {meta.shortName}
                        </div>
                        {showCategorySub && comp && (
                          <div className="text-xs text-[#544346] truncate">
                            {getCategoryShortScope(comp.categoryType)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="text-right leading-tight">
                        <div className="font-mono tabular-nums text-2xl font-extrabold text-[#762027]">
                          {team.totalPoints}
                        </div>
                        <div className="text-[11px] font-medium text-[#5E2B31]">แต้ม</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#C8B5B9]" />
                    </div>
                  </div>

                  {/* Full Thai stat bar (no cryptic abbreviations) */}
                  <div className="grid grid-cols-4 bg-[#E6DCDD] rounded-xl px-2 py-2 text-center divide-x divide-[#CFC1C3]">
                    <div>
                      <div className="text-[11px] text-[#544346]">แข่ง</div>
                      <div className="font-mono tabular-nums text-sm font-bold text-[#221718] mt-0.5">
                        {played}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#544346]">ชนะ</div>
                      <div className="font-mono tabular-nums text-sm font-bold text-[#762027] mt-0.5">
                        {team.wins}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#544346]">เสมอ</div>
                      <div className="font-mono tabular-nums text-sm font-bold text-[#4A3A3D] mt-0.5">
                        {team.draws}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#544346]">แพ้</div>
                      <div className="font-mono tabular-nums text-sm font-bold text-[#4A3A3D] mt-0.5">
                        {team.losses}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Desktop / Tablet: Clean Spacious Table */}
          <div className="hidden sm:block bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl overflow-hidden shadow-[0_1px_4px_rgba(35,26,27,0.03)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D3C4C6] bg-[#EAE0E1] text-xs font-semibold text-[#5E2B31]">
                    <th className="py-3.5 pl-4 pr-2 w-16 text-center">อันดับ</th>
                    <th className="py-3.5 px-3">ทีม</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">แข่ง</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">ชนะ</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">เสมอ</th>
                    <th className="py-3.5 px-3 text-right whitespace-nowrap">แพ้</th>
                    <th className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap bg-[#DFD2D4]/60 text-[#762027]">
                      แต้ม
                    </th>
                    <th className="py-3.5 pr-3 w-9" aria-hidden="true" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DED3D4] text-sm">
                  {rankedEntries.map(({ team, rank, isTied }) => {
                    const comp = compMap.get(team.competitionId);
                    const meta = getTeamMeta(team.name, team.colorCode);
                    const played = team.wins + team.draws + team.losses;
                    const rankCls =
                      rank === 1
                        ? 'bg-[#94262E] text-white'
                        : rank === 2
                          ? 'bg-[#DECED0] text-[#762027]'
                          : rank === 3
                            ? 'bg-[#EAE0E1] text-[#5E2B31] border border-[#C8B7BA]'
                            : 'text-[#544346]';
                    return (
                      <tr
                        key={team.id}
                        onClick={() => void handleOpenTeam(team)}
                        className="odd:bg-[#F3ECEC] even:bg-[#EAE0E1]/45 hover:bg-[#E5DADC] active:bg-[#DECED0] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pl-4 pr-2 text-center font-mono tabular-nums font-bold">
                          <div className="inline-flex flex-col items-center">
                            <span
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-sm ${rankCls}`}
                            >
                              {rank}
                            </span>
                            {isTied && (
                              <span className="text-[10px] font-sans font-medium text-[#5E2B31] mt-0.5 leading-none">
                                ร่วม
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TeamBadge name={team.name} colorCode={team.colorCode} size="md" />
                            <div className="min-w-0">
                              <div className="font-bold text-[#221718] truncate">{meta.fullName}</div>
                              {showCategorySub && comp && (
                                <div className="text-xs text-[#544346] truncate">
                                  {getCategoryShortScope(comp.categoryType)}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#4A3A3D]">
                          {played}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#762027] font-semibold">
                          {team.wins}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#544346]">
                          {team.draws}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#544346]">
                          {team.losses}
                        </td>
                        <td className="py-3.5 pl-3 pr-4 text-right font-mono tabular-nums text-lg font-extrabold text-[#762027] bg-[#EAE0E1]/70">
                          {team.totalPoints}
                        </td>
                        <td className="py-3.5 pr-3 text-right text-[#C8B5B9]">
                          <ChevronRight className="w-4 h-4 inline-block" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Team Roster Modal */}
      {selectedTeam && selectedMeta && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#221718]/45 backdrop-blur-[2px] md:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedTeam(null)}
        >
          <div
            className="w-full md:max-w-md max-h-[85dvh] bg-[#F3ECEC] rounded-t-3xl md:rounded-2xl overflow-hidden flex flex-col border border-[#D3C4C6]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-[#E6D6D8]" />
            </div>
            <div className="px-5 py-3.5 sm:py-4 border-b border-[#D3C4C6] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <TeamBadge name={selectedTeam.name} colorCode={selectedTeam.colorCode} size="md" />
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#221718] truncate">{selectedMeta.fullName}</h3>
                  <p className="text-xs text-[#544346]">
                    คะแนนรวม {selectedTeam.totalPoints} · ชนะ {selectedTeam.wins} เสมอ {selectedTeam.draws} แพ้ {selectedTeam.losses}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                aria-label="ปิด"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#544346] hover:bg-[#EAE0E1]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 pt-3 shrink-0">
              <div className="grid grid-cols-2 p-1 bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setModalTab('points')}
                  className={`min-h-[38px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    modalTab === 'points'
                      ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
                      : 'text-[#544346] hover:text-[#221718]'
                  }`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>ที่มาคะแนน ({selectedTeamScoreSources.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('roster')}
                  className={`min-h-[38px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    modalTab === 'roster'
                      ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
                      : 'text-[#544346] hover:text-[#221718]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>รายชื่อนักกีฬา ({rosterLoading ? '…' : roster.length})</span>
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto overscroll-contain pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
              {modalTab === 'points' ? (
                displayedSources.length === 0 && selectedTeamMatchHistory.losses.length === 0 ? (
                  <p className="text-sm text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl p-5 text-center">
                    {selectedTeam.totalPoints > 0
                      ? `ยังไม่มีประวัติแมตช์ที่บันทึกไว้ในระบบ (คะแนนรวม ${selectedTeam.totalPoints} แต้ม)`
                      : 'ยังไม่มีผลการแข่งขันที่ได้คะแนน'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {displayedSources.length === 0 ? (
                      <p className="text-sm text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl p-4 text-center">
                        ยังไม่มีนัดที่ได้คะแนน
                      </p>
                    ) : (
                      <ul className="divide-y divide-[#DED3D4] border border-[#D3C4C6] rounded-xl bg-[#F3ECEC] overflow-hidden">
                        {displayedSources.map((src) => (
                          <li key={src.id}>
                            <button
                              type="button"
                              onClick={() => {
                                if (!onSelectMatch) return;
                                setSelectedTeam(null);
                                onSelectMatch(src.match);
                              }}
                              className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                                onSelectMatch ? 'hover:bg-[#EAE0E1] active:bg-[#DECED0] cursor-pointer' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#221718] truncate">
                                  {src.sportName}
                                  {src.roundName ? (
                                    <span className="font-normal text-[#665256]"> · {src.roundName}</span>
                                  ) : null}
                                </div>
                                <div className="text-xs text-[#544346] truncate mt-0.5">
                                  {src.detail}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`font-mono tabular-nums text-sm font-extrabold whitespace-nowrap ${
                                    src.isWin
                                      ? 'text-[#762027]'
                                      : src.isLoss
                                        ? 'text-[#7A686C]'
                                        : 'text-[#544346]'
                                  }`}
                                >
                                  {src.isLoss ? '0' : `+${src.pointsEarned}`}
                                  <span className="font-sans text-[11px] font-medium ml-0.5">แต้ม</span>
                                </span>
                                {onSelectMatch && <ChevronRight className="w-3.5 h-3.5 text-[#C8B5B9]" />}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {selectedTeamMatchHistory.losses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowLosses((v) => !v)}
                        className="w-full min-h-[36px] text-xs font-medium text-[#665256] hover:text-[#762027] transition-colors cursor-pointer"
                      >
                        {showLosses
                          ? 'ซ่อนนัดที่แพ้'
                          : `แสดงนัดที่แพ้ (${selectedTeamMatchHistory.losses.length} นัด)`}
                      </button>
                    )}
                  </div>
                )
              ) : rosterLoading ? (
                <div className="h-20 bg-[#EAE0E1] rounded-xl animate-pulse" />
              ) : roster.length === 0 ? (
                <p className="text-sm text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl p-4 text-center">
                  ยังไม่มีการเพิ่มรายชื่อนักกีฬาในทีมนี้
                </p>
              ) : (
                <ul className="divide-y divide-[#DED3D4] border border-[#D3C4C6] rounded-xl">
                  {roster.map((m) => (
                    <li key={m.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-[#221718]">{m.athleteName}</span>
                      <span className="text-xs text-[#5E2B31] font-mono tabular-nums whitespace-nowrap">
                        {m.jerseyNumber ? `#${m.jerseyNumber} ` : ''}
                        <span className="font-sans">
                          {m.sportName ? `${m.sportName} · ` : ''}
                          {m.position || 'ผู้เล่น'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
