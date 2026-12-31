import { useMemo, useState } from 'react';
import { Calendar, CircleDot, MapPin, Shield } from 'lucide-react';
import { TeamBadge } from '../TeamBadge.tsx';
import { getCleanTeamLevelLabel } from '../../lib/teamFilter.ts';
import { getTeamMeta } from '../../lib/teamMeta.ts';
import { formatThaiDate } from '../../lib/validation.ts';
import { MATCH_STATUS_LABELS, type Match, type UserRole } from '../../types.ts';
import { getSetItems, getStatusPillStyle, ManageSectionHeader } from './manageShared.tsx';

interface ScoringDeskSectionProps {
  categoryMatches: Match[];
  activeCategoryLabel: string;
  isAdmin: boolean;
  userUid: string;
  userRole: UserRole;
  onSelectMatch: (match: Match) => void;
}

export function ScoringDeskSection({
  categoryMatches,
  activeCategoryLabel,
  isAdmin,
  userUid,
  userRole,
  onSelectMatch,
}: ScoringDeskSectionProps) {
  const [scoringStatusFilter, setScoringStatusFilter] = useState<'ALL' | 'LIVE' | 'UPCOMING'>('ALL');
  const [scoringSportFilter, setScoringSportFilter] = useState<string>('ALL');
  const [scoringVenueFilter, setScoringVenueFilter] = useState<string>('ALL');
  const [scoringMineOnly, setScoringMineOnly] = useState<boolean>(false);

  const activeMatchesForScoring = useMemo(
    () =>
      categoryMatches
        .filter((m) => m.status === 'LIVE' || m.status === 'UPCOMING')
        .sort((a, b) => {
          if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
          if (b.status === 'LIVE' && a.status !== 'LIVE') return 1;
          return `${a.matchDate} ${a.startTime}`.localeCompare(`${b.matchDate} ${b.startTime}`);
        }),
    [categoryMatches],
  );

  const scoringSportOptions = useMemo(
    () => Array.from(new Set(activeMatchesForScoring.map((m) => m.sportName).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th')),
    [activeMatchesForScoring],
  );

  const scoringVenueOptions = useMemo(
    () => Array.from(new Set(activeMatchesForScoring.map((m) => m.venue).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'th')),
    [activeMatchesForScoring],
  );

  const myAssignedScoringCount = useMemo(
    () => activeMatchesForScoring.filter((m) => m.refereeId === userUid).length,
    [activeMatchesForScoring, userUid],
  );

  const filteredScoringMatches = useMemo(() => {
    return activeMatchesForScoring.filter((m) => {
      if (scoringStatusFilter !== 'ALL' && m.status !== scoringStatusFilter) return false;
      if (scoringSportFilter !== 'ALL' && m.sportName !== scoringSportFilter) return false;
      if (scoringVenueFilter !== 'ALL' && m.venue !== scoringVenueFilter) return false;
      if (scoringMineOnly && m.refereeId !== userUid) return false;
      return true;
    });
  }, [activeMatchesForScoring, scoringStatusFilter, scoringSportFilter, scoringVenueFilter, scoringMineOnly, userUid]);

  const liveScoringCount = useMemo(
    () => activeMatchesForScoring.filter((m) => m.status === 'LIVE').length,
    [activeMatchesForScoring],
  );
  const upcomingScoringCount = useMemo(
    () => activeMatchesForScoring.filter((m) => m.status === 'UPCOMING').length,
    [activeMatchesForScoring],
  );

  const profile = { role: userRole };

  return (
    <div className="space-y-4">
              {<ManageSectionHeader title="โต๊ะจดคะแนน" count={filteredScoringMatches.length} unit="คู่ที่พร้อมจด" scopeSuffix={activeCategoryLabel} />}

              {!isAdmin && (
                <div className="rounded-2xl bg-[#EAE0E1] border border-[#D3C4C6] px-4 py-3 text-xs sm:text-sm text-[#4A3A3D] flex items-center gap-2.5">
                  <Shield className="w-4 h-4 text-[#762027] shrink-0" />
                  <span>
                    <strong className="text-[#221718]">บทบาทผู้นับคะแนน:</strong> แตะปุ่ม{' '}
                    <strong className="text-[#762027]">&ldquo;จดคะแนนคู่นี้&rdquo;</strong>{' '}
                    เพื่อเพิ่ม/ลดแต้มและปิดผลการแข่งขัน (ไม่สามารถแก้ไขข้อมูลรายการได้)
                  </span>
                </div>
              )}

              {/* Quick status + sport/venue filters for fast match finding */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { value: 'ALL' as const, label: 'ทั้งหมด', count: activeMatchesForScoring.length },
                    { value: 'LIVE' as const, label: 'กำลังแข่ง', count: liveScoringCount },
                    { value: 'UPCOMING' as const, label: 'รอแข่ง', count: upcomingScoringCount },
                  ]).map((opt) => {
                    const active = scoringStatusFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setScoringStatusFilter(opt.value)}
                        className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#94262E] text-white'
                            : 'bg-[#F3ECEC] border border-[#D3C4C6] text-[#4A3A3D] hover:bg-[#EAE0E1]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                            active ? 'bg-white/20 text-white' : 'bg-[#EAE0E1] text-[#762027]'
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}

                  {profile?.role === 'REFEREE' && myAssignedScoringCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setScoringMineOnly((v) => !v)}
                      className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        scoringMineOnly
                          ? 'bg-[#762027] text-white'
                          : 'bg-[#F3ECEC] border border-[#D3C4C6] text-[#762027] hover:bg-[#EAE0E1]'
                      }`}
                    >
                      <span>แมตช์ของฉัน</span>
                      <span
                        className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-md ${
                          scoringMineOnly ? 'bg-white/20 text-white' : 'bg-[#EAE0E1] text-[#762027]'
                        }`}
                      >
                        {myAssignedScoringCount}
                      </span>
                    </button>
                  )}
                </div>

                {(scoringSportOptions.length > 1 || scoringVenueOptions.length > 1) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {scoringSportOptions.length > 1 && (
                      <select
                        value={scoringSportFilter}
                        onChange={(e) => setScoringSportFilter(e.target.value)}
                        aria-label="กรองตามชนิดกีฬา"
                        className="min-h-[38px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 cursor-pointer"
                      >
                        <option value="ALL">ทุกกีฬา</option>
                        {scoringSportOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    )}
                    {scoringVenueOptions.length > 1 && (
                      <select
                        value={scoringVenueFilter}
                        onChange={(e) => setScoringVenueFilter(e.target.value)}
                        aria-label="กรองตามสนาม"
                        className="min-h-[38px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 cursor-pointer"
                      >
                        <option value="ALL">ทุกสนาม</option>
                        {scoringVenueOptions.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    )}
                    {(scoringSportFilter !== 'ALL' || scoringVenueFilter !== 'ALL' || scoringMineOnly) && (
                      <button
                        type="button"
                        onClick={() => {
                          setScoringSportFilter('ALL');
                          setScoringVenueFilter('ALL');
                          setScoringMineOnly(false);
                        }}
                        className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#762027] hover:bg-[#EAE0E1] cursor-pointer"
                      >
                        ล้างตัวกรอง
                      </button>
                    )}
                  </div>
                )}
              </div>

              {filteredScoringMatches.length === 0 ? (
                <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center text-sm text-[#544346]">
                  ไม่มีแมตช์ในเงื่อนไขที่เลือก
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredScoringMatches.map((m) => {
                    const setItems = getSetItems(m);
                    const home = m.participants[0];
                    const away = m.participants[1];
                    const homeMeta = home ? getTeamMeta(home.teamName, home.colorCode) : null;
                    const awayMeta = away ? getTeamMeta(away.teamName, away.colorCode) : null;
                    const isTwoTeam = m.participants.length === 2 && home && away && homeMeta && awayMeta;
                    return (
                      <div
                        key={m.id}
                        className="bg-[#F3ECEC] border border-[#D3C4C6] hover:border-[#C2ADB0] rounded-2xl p-4 sm:p-5 shadow-[0_1px_4px_rgba(35,26,27,0.03)] transition-colors space-y-3.5 flex flex-col justify-between"
                      >
                        <div className="space-y-3.5">
                          <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
                            <div className="flex items-center gap-1.5 min-w-0 text-[#4A3A3D]">
                              <CircleDot className="w-4 h-4 text-[#665256] shrink-0" />
                              <span className="font-semibold text-[#221718] truncate">{m.sportName}</span>
                              <span aria-hidden="true" className="text-[#C8B5B9]">·</span>
                              <span className="text-[#544346] truncate">{getCleanTeamLevelLabel(m.categoryType)}</span>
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

                          {isTwoTeam ? (
                            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 py-1">
                              <div className="flex items-center gap-2 min-w-0">
                                <TeamBadge name={home.teamName} colorCode={home.colorCode} size="sm" />
                                <span className="text-[15px] font-bold text-[#221718] truncate">
                                  {homeMeta.shortName}
                                </span>
                              </div>
                              <div className="font-mono tabular-nums text-2xl font-bold flex items-center gap-1.5 px-1 shrink-0">
                                <span className={home.score > away.score ? 'text-[#94262E]' : 'text-[#221718]'}>
                                  {home.score}
                                </span>
                                <span className="text-[#BFAEB1] font-normal text-lg">-</span>
                                <span className={away.score > home.score ? 'text-[#94262E]' : 'text-[#221718]'}>
                                  {away.score}
                                </span>
                              </div>
                              <div className="flex items-center justify-end gap-2 min-w-0">
                                <span className="text-[15px] font-bold text-[#221718] truncate text-right">
                                  {awayMeta.shortName}
                                </span>
                                <TeamBadge name={away.teamName} colorCode={away.colorCode} size="sm" />
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-semibold text-[#221718]">
                              {m.participants.slice(0, 3).map((p) => {
                                const meta = getTeamMeta(p.teamName, p.colorCode);
                                return (
                                  <span key={p.teamId} className="inline-flex items-center gap-1.5 min-w-0">
                                    <TeamBadge name={p.teamName} colorCode={p.colorCode} size="sm" />
                                    <span className="truncate">{meta.shortName}</span>
                                    <span className="font-mono tabular-nums text-[#94262E]">{p.score}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#544346]">
                            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                              <Calendar className="w-3.5 h-3.5 text-[#665256] shrink-0" />
                              <span>{formatThaiDate(m.matchDate)}</span>
                              <span aria-hidden="true" className="text-[#C8B5B9]">·</span>
                              <span>{m.startTime}{m.endTime ? ` - ${m.endTime}` : ''}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-[#665256] shrink-0" />
                              <span className="truncate">{m.venue}</span>
                            </span>
                          </div>

                          {setItems.length > 0 && (
                            <div className="bg-[#E6DCDD] rounded-xl px-3.5 py-2 text-xs flex flex-wrap items-center gap-y-1">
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
                        </div>

                        <div className="pt-1 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectMatch(m)}
                            className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.98] cursor-pointer"
                          >
                            จดคะแนนคู่นี้
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
    </div>
  );
}
