import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  Info,
  MapPin,
  Minus,
  Pencil,
  Play,
  Plus,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useMatchScoreLogs } from '../hooks/useSportsData.ts';
import {
  completeCurrentSet,
  deleteMatch,
  finalizeMatchResults,
  listTeamAthletes,
  recordScoreDelta,
  recordSetPointDelta,
  setMatchPeriod,
  setMatchStatus,
  updateSetScoreRecord,
} from '../../backend/sportsService.ts';
import {
  countSetsWonFromHistory,
  evaluateSetStatus,
  getActiveSetScores,
  getSportRule,
} from '../lib/sportRules.ts';
import { formatThaiDate, parseFirestoreErrorMessage } from '../lib/validation.ts';
import { getTeamMeta } from '../lib/teamMeta.ts';
import { TeamBadge } from './TeamBadge.tsx';
import { TeamRostersBlock } from './match-drawer/TeamRostersBlock.tsx';
import { ScoreAuditHistory } from './match-drawer/ScoreAuditHistory.tsx';
import { AdminMatchControls } from './match-drawer/AdminMatchControls.tsx';
import {
  MATCH_STATUS_LABELS,
  RESULT_LABELS,
  type Match,
  type TeamAthlete,
} from '../types.ts';

interface MatchDetailDrawerProps {
  match: Match | null;
  onClose: () => void;
}

export function MatchDetailDrawer({ match, onClose }: MatchDetailDrawerProps) {
  const { user, profile, canScore, isAdmin, isSuperAdmin } = useAuth();
  const { logs, loading: logsLoading } = useMatchScoreLogs(match?.id ?? null);
  const [note, setNote] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rosters, setRosters] = useState<Record<string, TeamAthlete[]>>({});
  const [editingSetNum, setEditingSetNum] = useState<number | null>(null);
  const [editSetHome, setEditSetHome] = useState<string>('0');
  const [editSetAway, setEditSetAway] = useState<string>('0');

  useEffect(() => {
    setFeedback(null);
    setConfirmFinish(false);
    setConfirmReopen(false);
    setConfirmDelete(false);
    setNote('');
    setEditingSetNum(null);
    if (!match) {
      setRosters({});
      return;
    }
    let cancelled = false;
    const matchSportNorm = (match.sportName || '').replace(/\s+/g, ' ').trim().toLowerCase();
    Promise.all(
      match.participants.map(async (p) => {
        try {
          const items = await listTeamAthletes(p.teamId);
          // Filter strictly to athletes matching this match's sport (avoid showing runners in a football match)
          const filtered = items.filter((m) => {
            if (m.sportId && match.sportId && m.sportId === match.sportId) return true;
            if (m.sportName && matchSportNorm) {
              return m.sportName.replace(/\s+/g, ' ').trim().toLowerCase() === matchSportNorm;
            }
            return false;
          });
          return [p.teamId, filtered] as [string, TeamAthlete[]];
        } catch {
          return [p.teamId, [] as TeamAthlete[]] as [string, TeamAthlete[]];
        }
      }),
    ).then((entries) => {
      if (cancelled) return;
      const map: Record<string, TeamAthlete[]> = {};
      for (const [id, list] of entries) {
        if (list.length > 0) map[id] = list;
      }
      setRosters(map);
    });
    return () => {
      cancelled = true;
    };
  }, [match?.id, match?.sportId, match?.sportName]);

  // Lock background scroll on mobile & allow Escape key close
  useEffect(() => {
    if (!match) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [match, onClose]);

  if (!match) return null;

  const isLocked = match.status === 'FINISHED' || match.status === 'CANCELLED';
  const assignedToOtherReferee =
    !isAdmin &&
    profile?.role === 'REFEREE' &&
    match.refereeId !== '' &&
    match.refereeId !== user?.uid;
  const allowScoringNow = canScore && !isLocked && !assignedToOtherReferee;

  const rule = getSportRule(match.sportName, match.scoreType);
  const isTwoTeamSets = match.scoreType === 'SETS' && match.participants.length === 2;
  const home = match.participants[0];
  const away = match.participants[1];

  const setList = isTwoTeamSets ? getActiveSetScores(match) : [];
  const activeSet = isTwoTeamSets ? setList.find((s) => !s.winnerTeamId) || null : null;
  const evalStatus =
    isTwoTeamSets && activeSet
      ? evaluateSetStatus(rule, activeSet.setNumber, activeSet.homeScore, activeSet.awayScore)
      : null;
  const setsWonHistory =
    isTwoTeamSets && home && away
      ? countSetsWonFromHistory(setList, home.teamId, away.teamId)
      : { homeSets: 0, awaySets: 0 };
  const matchDecided =
    isTwoTeamSets &&
    (setsWonHistory.homeSets >= rule.setsToWin || setsWonHistory.awaySets >= rule.setsToWin);

  const activePeriodIdx = Math.max(1, match.currentPeriod || 1);
  const activePeriodLabel =
    match.scoreType === 'POINTS' && rule.periods.length > 0
      ? rule.periods[activePeriodIdx - 1] || rule.periods[0]
      : null;

  const triggerHaptic = (ms = 15) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  };

  const handlePointScore = async (teamId: string, delta: number) => {
    if (!user) return;
    setBusyKey(`${teamId}_${delta}`);
    setFeedback(null);
    triggerHaptic(15);
    const trimmed = note.trim();
    const composedNote =
      activePeriodLabel && !trimmed.startsWith(activePeriodLabel)
        ? `${activePeriodLabel} · ${trimmed || (delta > 0 ? `+${delta} แต้ม` : `${delta} แต้ม`)}`
        : trimmed;
    try {
      await recordScoreDelta(
        {
          uid: user.uid,
          fullName: profile?.fullName || user.displayName || 'กรรมการ',
        },
        match.id,
        teamId,
        delta,
        composedNote,
      );
      setNote('');
      setFeedback({ type: 'ok', text: `อัปเดตคะแนน (${delta > 0 ? `+${delta}` : delta}) แล้ว` });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSetPoint = async (side: 'HOME' | 'AWAY', delta: number) => {
    if (!user) return;
    setBusyKey(`set_${side}_${delta}`);
    setFeedback(null);
    triggerHaptic(15);
    try {
      await recordSetPointDelta(
        {
          uid: user.uid,
          fullName: profile?.fullName || user.displayName || 'กรรมการ',
        },
        match.id,
        side,
        delta,
        note,
      );
      setNote('');
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCompleteSet = async (forcedSide?: 'HOME' | 'AWAY') => {
    if (!user || !activeSet) return;
    setBusyKey('close_set');
    setFeedback(null);
    triggerHaptic(35);
    try {
      await completeCurrentSet(
        {
          uid: user.uid,
          fullName: profile?.fullName || user.displayName || 'กรรมการ',
        },
        match.id,
        forcedSide,
      );
      setNote('');
      setFeedback({
        type: 'ok',
        text: `บันทึกผลการแข่งขันเซ็ตที่ ${activeSet.setNumber} (${activeSet.homeScore}–${activeSet.awayScore}) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveSetEdit = async (setNum: number) => {
    if (!user) return;
    const h = Number(editSetHome);
    const a = Number(editSetAway);
    if (!Number.isFinite(h) || !Number.isFinite(a) || h < 0 || a < 0) {
      setFeedback({ type: 'error', text: 'กรุณากรอกคะแนนเป็นตัวเลขที่ถูกต้อง (0–99)' });
      return;
    }
    setBusyKey(`edit_set_${setNum}`);
    setFeedback(null);
    try {
      await updateSetScoreRecord(
        {
          uid: user.uid,
          fullName: profile?.fullName || user.displayName || 'กรรมการ',
        },
        match.id,
        setNum,
        h,
        a,
      );
      setEditingSetNum(null);
      setFeedback({ type: 'ok', text: `แก้ไขสกอร์เซ็ตที่ ${setNum} เป็น ${h}–${a} เรียบร้อยแล้ว` });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handlePeriodChange = async (periodNum: number) => {
    setBusyKey(`period_${periodNum}`);
    setFeedback(null);
    try {
      await setMatchPeriod(match.id, periodNum);
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartLive = async () => {
    setBusyKey('start');
    setFeedback(null);
    try {
      await setMatchStatus(match.id, 'LIVE');
      setFeedback({ type: 'ok', text: 'เปลี่ยนสถานะเป็นกำลังแข่งขันแล้ว' });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleFinalize = async () => {
    setBusyKey('finish');
    setFeedback(null);
    try {
      await finalizeMatchResults(match.id);
      setConfirmFinish(false);
      setFeedback({ type: 'ok', text: 'สรุปผลแพ้/ชนะ และรวมแต้มให้ทีมเรียบร้อยแล้ว' });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelMatch = async () => {
    setBusyKey('cancel');
    setFeedback(null);
    try {
      await setMatchStatus(match.id, 'CANCELLED');
      setFeedback({ type: 'ok', text: 'ยกเลิกการแข่งขันนี้แล้ว' });
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async () => {
    setBusyKey('delete');
    try {
      await deleteMatch(match);
      onClose();
    } catch (err) {
      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
      setBusyKey(null);
    }
  };

  const stepOptions = rule.pointSteps;

  const twoTeamHome = match.participants.length === 2 ? match.participants[0] : null;
  const twoTeamAway = match.participants.length === 2 ? match.participants[1] : null;
  const statusTone =
    match.status === 'LIVE'
      ? 'text-[#94262E]'
      : match.status === 'FINISHED'
        ? 'text-[#5E2B31]'
        : match.status === 'CANCELLED'
          ? 'text-[#665256]'
          : 'text-[#544346]';

  const getLeadSummary = () => {
    if (!twoTeamHome || !twoTeamAway) return null;
    if (match.status === 'UPCOMING' || match.status === 'CANCELLED') return null;
    if (twoTeamHome.score === twoTeamAway.score) return 'เสมอกันอยู่';
    const leader = twoTeamHome.score > twoTeamAway.score ? twoTeamHome : twoTeamAway;
    const leaderMeta = getTeamMeta(leader.teamName, leader.colorCode);
    const diff = Math.abs(twoTeamHome.score - twoTeamAway.score);
    const unit = isTwoTeamSets ? 'เซ็ต' : match.sportUnit;
    return match.status === 'FINISHED'
      ? `${leaderMeta.shortName} ชนะ ${diff} ${unit}`
      : `${leaderMeta.shortName} นำ ${diff} ${unit}`;
  };

  const leadSummary = getLeadSummary();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#221718]/45 backdrop-blur-[2px] md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`${match.sportName} ${match.competitionName}`}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-2xl max-h-[92dvh] bg-[#F3ECEC] rounded-t-3xl md:rounded-2xl overflow-hidden flex flex-col shadow-xl border border-[#D3C4C6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#E6D6D8]" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-[#D3C4C6] flex items-start justify-between gap-2.5 shrink-0 bg-[#F3ECEC]">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs text-[#544346] flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#762027]">{match.categoryType}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">{match.competitionName}</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#221718] mt-0.5 leading-snug truncate">
              {match.sportName}
              {match.roundName ? ` — ${match.roundName}` : ''}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] sm:text-xs text-[#544346] mt-0.5 sm:mt-1">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#665256] shrink-0" />
                <span className="hidden sm:inline">{formatThaiDate(match.matchDate)} · </span>
                <span className="font-mono tabular-nums">
                  {match.startTime}{match.endTime ? `–${match.endTime}` : ''}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 truncate max-w-[180px] sm:max-w-none">
                <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#665256] shrink-0" />
                <span className="truncate">{match.venue}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#544346] hover:bg-[#EAE0E1] hover:text-[#221718] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto overscroll-contain px-3.5 sm:px-5 py-3.5 sm:py-5 space-y-4 sm:space-y-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
          {/* Rule Summary Strip (for viewers at top) */}
          {!allowScoringNow && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#EAE0E1] border border-[#D3C4C6] text-xs text-[#4A3A3D] leading-relaxed">
              <Info className="w-4 h-4 text-[#5E2B31] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#221718]">{rule.labelTh}: </span>
                <span>{rule.summaryTh}</span>
              </div>
            </div>
          )}

          {/* Calm, Daylight-Friendly Scoreboard Surface */}
          <div className="bg-[#EAE0E1] border border-[#CCBDBE] rounded-2xl p-3.5 sm:p-5 space-y-4">
            {/* Clear Role Strip for Active Scorer */}
            {allowScoringNow && (
              <div className="rounded-xl bg-[#F3ECEC] border border-[#D3C4C6] px-3 py-2 text-[11px] sm:text-xs text-[#544346] flex items-center justify-between gap-2">
                <span>
                  <strong className="text-[#762027]">
                    {isSuperAdmin ? 'ผู้ดูแลสูงสุด' : isAdmin ? 'แอดมิน' : 'ผู้นับคะแนน'}
                  </strong>{' '}
                  · แตะปุ่ม <strong className="text-[#221718]">+ แต้ม</strong> เพื่อจดคะแนน
                </span>
                {!isAdmin && (
                  <span className="text-[#665256] shrink-0 hidden sm:inline">แก้ไขข้อมูลแมตช์ไม่ได้</span>
                )}
              </div>
            )}

            {/* Top Status Row (clean unboxed text) */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#544346] truncate">
                {isTwoTeamSets
                  ? `ชนะ ${rule.setsToWin} ใน ${rule.maxSets} เซ็ต (${rule.federation})`
                  : `หน่วย: ${match.sportUnit}${activePeriodLabel ? ` · ${activePeriodLabel}` : ''}`}
              </span>
              <span className={`inline-flex items-center gap-1.5 font-semibold shrink-0 whitespace-nowrap ${statusTone}`}>
                {match.status === 'LIVE' && (
                  <span className="w-2 h-2 rounded-full bg-[#94262E] animate-pulse" aria-hidden="true" />
                )}
                {MATCH_STATUS_LABELS[match.status]}
              </span>
            </div>

            {isTwoTeamSets && home && away ? (
              <>
                {/* Sets Won Overview */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl px-3 py-3 sm:p-4">
                  {(() => {
                    const hMeta = getTeamMeta(home.teamName, home.colorCode);
                    const aMeta = getTeamMeta(away.teamName, away.colorCode);
                    return (
                      <>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamBadge name={home.teamName} colorCode={home.colorCode} size="sm" />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-[#221718] truncate">
                                {hMeta.shortName}
                              </div>
                              {hMeta.subName && (
                                <div className="text-[11px] text-[#665256] truncate">{hMeta.subName}</div>
                              )}
                            </div>
                          </div>
                          {match.status === 'FINISHED' && home.result !== 'PENDING' && (
                            <div className={`text-[11px] mt-1 font-semibold ${home.result === 'WIN' ? 'text-[#762027]' : 'text-[#665256]'}`}>
                              {RESULT_LABELS[home.result]}
                            </div>
                          )}
                        </div>

                        <div className="text-center shrink-0 px-2">
                          <div className="text-[10px] text-[#665256] font-medium mb-0.5 whitespace-nowrap">
                            เซ็ตที่ชนะ
                          </div>
                          <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold leading-none text-[#221718] whitespace-nowrap">
                            {home.score} <span className="text-[#C8B5B9] font-normal">–</span> {away.score}
                          </div>
                        </div>

                        <div className="min-w-0 text-right">
                          <div className="flex items-center justify-end gap-2 min-w-0">
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-[#221718] truncate">
                                {aMeta.shortName}
                              </div>
                              {aMeta.subName && (
                                <div className="text-[11px] text-[#665256] truncate">{aMeta.subName}</div>
                              )}
                            </div>
                            <TeamBadge name={away.teamName} colorCode={away.colorCode} size="sm" />
                          </div>
                          {match.status === 'FINISHED' && away.result !== 'PENDING' && (
                            <div className={`text-[11px] mt-1 font-semibold ${away.result === 'WIN' ? 'text-[#762027]' : 'text-[#665256]'}`}>
                              {RESULT_LABELS[away.result]}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Live Active Set Scoring Console */}
                {allowScoringNow && activeSet && evalStatus && !matchDecided && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-0.5">
                      <span className="font-semibold text-[#221718]">
                        เซ็ตที่ {activeSet.setNumber}
                        {evalStatus.isDecidingSet ? ' (เซ็ตตัดสิน)' : ''} · เป้า {evalStatus.targetPoints} แต้ม
                        {evalStatus.hardCap ? ` (สูงสุด ${evalStatus.hardCap})` : ''}
                      </span>
                      {evalStatus.badgeText && (
                        <span className="font-bold text-[#762027] text-xs whitespace-nowrap">
                          {evalStatus.badgeText}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                      {([
                        { side: 'HOME' as const, team: home, pts: activeSet.homeScore },
                        { side: 'AWAY' as const, team: away, pts: activeSet.awayScore },
                      ]).map(({ side, team, pts }) => {
                        const meta = getTeamMeta(team.teamName, team.colorCode);
                        const isSetPt = evalStatus.setPointSide === side;
                        const isSetWinner = evalStatus.winnerSide === side;
                        const borderCls = isSetWinner
                          ? 'border-[#94262E] ring-1 ring-[#94262E]/25'
                          : isSetPt
                            ? 'border-[#94262E]/55'
                            : 'border-[#C8B7BA]';
                        return (
                          <div
                            key={team.teamId}
                            className={`bg-[#F3ECEC] rounded-2xl p-3 sm:p-4 border flex flex-col justify-between transition-colors ${borderCls}`}
                          >
                            <div className="flex items-start gap-2 min-h-[38px]">
                              <TeamBadge name={team.teamName} colorCode={team.colorCode} size="sm" />
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-[#221718] leading-tight truncate">
                                  {meta.shortName}
                                </div>
                                {meta.subName && (
                                  <div className="text-[11px] text-[#665256] truncate mt-0.5">
                                    {meta.subName}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className={`font-mono tabular-nums text-5xl sm:text-6xl font-extrabold leading-none text-center my-3 sm:my-4 tracking-tight ${
                              (side === 'HOME' ? activeSet.homeScore > activeSet.awayScore : activeSet.awayScore > activeSet.homeScore)
                                ? 'text-[#94262E]'
                                : 'text-[#221718]'
                            }`}>
                              {pts}
                            </div>

                            <div className="space-y-2">
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => void handleSetPoint(side, 1)}
                                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[60px] px-2 rounded-xl bg-[#94262E] hover:bg-[#762027] active:bg-[#651C22] text-white text-lg sm:text-xl font-bold disabled:opacity-50 active:scale-[0.97] transition-all cursor-pointer"
                                aria-label={`เพิ่มแต้ม ${team.teamName} 1 แต้ม`}
                              >
                                <Plus className="w-5 h-5 stroke-[2.75]" />
                                <span className="font-mono tabular-nums">1</span>
                                <span className="text-sm font-semibold">แต้ม</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyKey !== null || pts === 0}
                                onClick={() => void handleSetPoint(side, -1)}
                                className="w-full inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-xl bg-[#EAE0E1] hover:bg-[#DDD2D3] text-[#4A3A3D] border border-[#C8B7BA] font-mono tabular-nums text-sm font-semibold disabled:opacity-40 active:scale-[0.97] transition-all cursor-pointer"
                                aria-label={`ลดแต้ม ${team.teamName} 1 แต้ม`}
                              >
                                <Minus className="w-4 h-4" />
                                <span>1</span>
                                <span className="font-sans text-xs font-medium">ลด</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Close Set CTA */}
                    {evalStatus.winnerSide ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void handleCompleteSet(evalStatus.winnerSide ?? undefined)}
                        className="w-full min-h-[50px] px-4 rounded-xl bg-[#5E2B31] hover:bg-[#4D2227] text-white text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                      >
                        <Flag className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          จบเซ็ตที่ {activeSet.setNumber} ·{' '}
                          {getTeamMeta(
                            evalStatus.winnerSide === 'HOME' ? home.teamName : away.teamName,
                            evalStatus.winnerSide === 'HOME' ? home.colorCode : away.colorCode,
                          ).shortName}{' '}
                          ชนะ{' '}
                          {evalStatus.winnerSide === 'HOME'
                            ? `${activeSet.homeScore}–${activeSet.awayScore}`
                            : `${activeSet.awayScore}–${activeSet.homeScore}`}
                        </span>
                      </button>
                    ) : (
                      activeSet.homeScore !== activeSet.awayScore && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => void handleCompleteSet()}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#F3ECEC] hover:bg-[#E1D6D8] text-[#4A3A3D] border border-[#C8B7BA] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            ปิดเซ็ตตามสกอร์นำ ({activeSet.homeScore}–{activeSet.awayScore})
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                {allowScoringNow && matchDecided && (
                  <div className="bg-[#E5DADC] border border-[#C2ADB0] rounded-xl px-4 py-3 text-xs sm:text-sm font-medium text-[#5E2B31]">
                    แข่งขันครบ {rule.setsToWin} เซ็ตตัดสินแล้ว ({home.score}–{away.score} เซ็ต) กรุณาตรวจสอบสกอร์แล้วกด{' '}
                    <span className="font-bold underline">จบการแข่งขันและสรุปผล</span> ด้านล่าง
                  </div>
                )}

                {/* Set-by-Set Score History Table */}
                <div className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-xl overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-[#EAE0E1] border-b border-[#D3C4C6] flex items-center justify-between gap-2 text-xs font-semibold text-[#4A3A3D]">
                    <span className="shrink-0">ตารางสกอร์แต่ละเซ็ต</span>
                    <span className="font-normal text-[#665256] truncate text-right">
                      {getTeamMeta(home.teamName, home.colorCode).shortName} vs {getTeamMeta(away.teamName, away.colorCode).shortName}
                    </span>
                  </div>
                  <div className="divide-y divide-[#DED3D4]">
                    {setList.map((s) => {
                      const homeWon = s.winnerTeamId === home.teamId;
                      const awayWon = s.winnerTeamId === away.teamId;
                      const isEditing = editingSetNum === s.setNumber;
                      return (
                        <div key={s.setNumber} className="px-3.5 py-2.5">
                          {isEditing ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[#221718] w-14">เซ็ต {s.setNumber}</span>
                              <input
                                type="number"
                                min={0}
                                max={99}
                                value={editSetHome}
                                onChange={(e) => setEditSetHome(e.target.value)}
                                aria-label={`สกอร์ ${home.teamName} เซ็ต ${s.setNumber}`}
                                className="w-16 min-h-[42px] px-2 rounded-lg bg-[#EAE0E1] border border-[#C8B7BA] text-[#221718] font-mono tabular-nums text-base font-bold text-center focus:outline-none focus:ring-2 focus:ring-[#94262E]/35"
                              />
                              <span className="text-[#665256] font-mono">–</span>
                              <input
                                type="number"
                                min={0}
                                max={99}
                                value={editSetAway}
                                onChange={(e) => setEditSetAway(e.target.value)}
                                aria-label={`สกอร์ ${away.teamName} เซ็ต ${s.setNumber}`}
                                className="w-16 min-h-[42px] px-2 rounded-lg bg-[#EAE0E1] border border-[#C8B7BA] text-[#221718] font-mono tabular-nums text-base font-bold text-center focus:outline-none focus:ring-2 focus:ring-[#94262E]/35"
                              />
                              <div className="flex items-center gap-1.5 ml-auto">
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void handleSaveSetEdit(s.setNumber)}
                                  className="min-h-[40px] px-3.5 rounded-lg bg-[#94262E] hover:bg-[#762027] text-white text-xs font-bold cursor-pointer"
                                >
                                  บันทึก
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSetNum(null)}
                                  className="min-h-[40px] px-3 rounded-lg border border-[#C8B7BA] text-[#4A3A3D] hover:bg-[#EAE0E1] text-xs cursor-pointer"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="font-semibold text-[#221718] whitespace-nowrap shrink-0">
                                  เซ็ต {s.setNumber}
                                </span>
                                {s.winnerTeamId ? (
                                  <span className="text-[11px] text-[#544346] truncate">
                                    ชนะ: {getTeamMeta(homeWon ? home.teamName : away.teamName, homeWon ? home.colorCode : away.colorCode).shortName}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#94262E] font-medium whitespace-nowrap shrink-0">
                                    กำลังแข่งขัน
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono tabular-nums text-sm sm:text-base font-bold whitespace-nowrap">
                                  <span className={homeWon ? 'text-[#762027] underline underline-offset-4' : 'text-[#4A3A3D]'}>
                                    {s.homeScore}
                                  </span>
                                  <span className="text-[#C8B5B9] mx-1">–</span>
                                  <span className={awayWon ? 'text-[#762027] underline underline-offset-4' : 'text-[#4A3A3D]'}>
                                    {s.awayScore}
                                  </span>
                                </span>
                                {allowScoringNow && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSetNum(s.setNumber);
                                      setEditSetHome(String(s.homeScore));
                                      setEditSetAway(String(s.awayScore));
                                    }}
                                    aria-label={`แก้ไขสกอร์เซ็ต ${s.setNumber}`}
                                    className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center bg-[#EAE0E1] hover:bg-[#DDD2D3] text-[#4A3A3D] border border-[#D3C4C6] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              /* Standard POINTS / TIME Scoreboard */
              <>
                {allowScoringNow && rule.periods.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    <span className="text-xs text-[#544346] whitespace-nowrap shrink-0 mr-1">ช่วงเวลา:</span>
                    {rule.periods.map((pLabel, i) => {
                      const pNum = i + 1;
                      const isCurrent = activePeriodIdx === pNum;
                      return (
                        <button
                          key={pLabel}
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void handlePeriodChange(pNum)}
                          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#94262E] text-white'
                              : 'bg-[#F3ECEC] text-[#4A3A3D] border border-[#C8B7BA] hover:bg-[#E1D6D8]'
                          }`}
                        >
                          {pLabel}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  className={`grid gap-2.5 sm:gap-3.5 ${
                    match.participants.length === 2 ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {match.participants.map((p) => {
                    const meta = getTeamMeta(p.teamName, p.colorCode);
                    const isTwoTeam = match.participants.length === 2;
                    const primaryMultiSteps = stepOptions.filter((s) => s > 1);
                    const isLeading =
                      isTwoTeam &&
                      match.status !== 'UPCOMING' &&
                      match.status !== 'CANCELLED' &&
                      twoTeamHome &&
                      twoTeamAway &&
                      p.score > (p.teamId === twoTeamHome.teamId ? twoTeamAway.score : twoTeamHome.score);
                    return (
                      <div
                        key={p.teamId}
                        className={`bg-[#F3ECEC] rounded-2xl p-3 sm:p-4 border flex flex-col justify-between transition-colors ${
                          isLeading ? 'border-[#94262E]/40' : 'border-[#C8B7BA]'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-h-[38px]">
                          <TeamBadge name={p.teamName} colorCode={p.colorCode} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-[#221718] leading-tight truncate">
                              {meta.shortName}
                            </div>
                            {meta.subName && (
                              <div className="text-[11px] text-[#665256] truncate mt-0.5">
                                {meta.subName}
                              </div>
                            )}
                            {match.status === 'FINISHED' && p.result !== 'PENDING' && (
                              <span
                                className={`inline-block mt-0.5 text-[11px] font-semibold whitespace-nowrap ${
                                  p.result === 'WIN' ? 'text-[#762027]' : 'text-[#665256]'
                                }`}
                              >
                                {RESULT_LABELS[p.result]}
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className={`font-mono tabular-nums font-extrabold tracking-tight leading-none my-3 sm:my-4 ${
                            isLeading ? 'text-[#94262E]' : 'text-[#221718]'
                          } ${isTwoTeam ? 'text-5xl sm:text-6xl text-center' : 'text-4xl sm:text-5xl'}`}
                        >
                          {p.score}
                        </div>

                        {allowScoringNow && (
                          <div className="space-y-2">
                            {stepOptions.length === 1 ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void handlePointScore(p.teamId, stepOptions[0])}
                                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[60px] px-2 rounded-xl bg-[#94262E] hover:bg-[#762027] active:bg-[#651C22] text-white text-lg sm:text-xl font-bold disabled:opacity-50 active:scale-[0.97] transition-all cursor-pointer"
                                  aria-label={`เพิ่มคะแนน ${p.teamName} ${stepOptions[0]} แต้ม`}
                                >
                                  <Plus className="w-5 h-5 stroke-[2.75]" />
                                  <span className="font-mono tabular-nums">{stepOptions[0]}</span>
                                  <span className="text-sm font-semibold">{match.sportUnit || 'แต้ม'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey !== null || p.score === 0}
                                  onClick={() => void handlePointScore(p.teamId, -1)}
                                  className="w-full inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-xl bg-[#EAE0E1] hover:bg-[#DDD2D3] text-[#4A3A3D] border border-[#C8B7BA] font-mono tabular-nums text-sm font-semibold disabled:opacity-40 active:scale-[0.97] transition-all cursor-pointer"
                                  aria-label={`ลดคะแนน ${p.teamName} 1 แต้ม`}
                                >
                                  <Minus className="w-4 h-4" />
                                  <span>1</span>
                                  <span className="font-sans text-xs font-medium">ลด</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {primaryMultiSteps.map((step) => (
                                    <button
                                      key={step}
                                      type="button"
                                      disabled={busyKey !== null}
                                      onClick={() => void handlePointScore(p.teamId, step)}
                                      className="inline-flex items-center justify-center gap-0.5 min-h-[52px] px-1 rounded-xl bg-[#94262E] hover:bg-[#762027] active:bg-[#651C22] text-white font-mono tabular-nums text-lg font-bold disabled:opacity-50 active:scale-[0.97] transition-all cursor-pointer"
                                    >
                                      <Plus className="w-4 h-4 stroke-[2.5]" />
                                      <span>{step}</span>
                                    </button>
                                  ))}
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() => void handlePointScore(p.teamId, 1)}
                                    className="inline-flex items-center justify-center gap-0.5 min-h-[46px] px-1 rounded-xl bg-[#E5DADC] hover:bg-[#DECED0] text-[#762027] border border-[#C2ADB0] font-mono tabular-nums text-base font-bold disabled:opacity-50 active:scale-[0.97] transition-all cursor-pointer"
                                  >
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                    <span>1</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey !== null || p.score === 0}
                                    onClick={() => void handlePointScore(p.teamId, -1)}
                                    className="inline-flex items-center justify-center gap-0.5 min-h-[46px] px-1 rounded-xl bg-[#EAE0E1] hover:bg-[#DDD2D3] text-[#4A3A3D] border border-[#C8B7BA] font-mono tabular-nums text-sm font-semibold disabled:opacity-40 active:scale-[0.97] transition-all cursor-pointer"
                                    aria-label={`ลดคะแนน ${p.teamName} 1 แต้ม`}
                                  >
                                    <Minus className="w-4 h-4" />
                                    <span>1</span>
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Quiet lead / tie summary line for viewers & staff */}
            {leadSummary && !allowScoringNow && (
              <div className="text-center text-xs sm:text-sm font-semibold text-[#762027] pt-0.5">
                {leadSummary}
              </div>
            )}

            {/* Quick Note Presets & Input */}
            {allowScoringNow && (!isTwoTeamSets || !matchDecided) && (
              <div className="space-y-2 pt-2 border-t border-[#D3C4C6]">
                <div className="text-[11px] font-medium text-[#544346]">
                  บันทึกเหตุผล (ไม่บังคับ)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rule.quickNotes.map((preset) => {
                    const active = note === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setNote(active ? '' : preset)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors border cursor-pointer ${
                          active
                            ? 'bg-[#5E2B31] text-white border-[#5E2B31] font-semibold'
                            : 'bg-[#F3ECEC] text-[#4A3A3D] border-[#C8B7BA] hover:bg-[#E1D6D8]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <label htmlFor="score-note" className="sr-only">
                  หมายเหตุการบันทึกคะแนน
                </label>
                <input
                  id="score-note"
                  type="text"
                  maxLength={255}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="พิมพ์หมายเหตุเพิ่มเติม เช่น ชื่อผู้ทำคะแนน..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F3ECEC] border border-[#C8B7BA] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/30 focus:border-[#94262E]"
                />
              </div>
            )}
          </div>

          {/* Rule summary shown below scoreboard for active referees */}
          {allowScoringNow && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#EAE0E1] border border-[#D3C4C6] text-xs text-[#4A3A3D] leading-relaxed">
              <Info className="w-4 h-4 text-[#5E2B31] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#221718]">{rule.labelTh}: </span>
                <span>{rule.summaryTh}</span>
              </div>
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-medium border ${
                feedback.type === 'ok'
                  ? 'bg-[#E5DADC] border-[#C2ADB0] text-[#5E2B31]'
                  : 'bg-[#E8DCDE] border-[#C8ABAD] text-[#762027]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {assignedToOtherReferee && !isLocked && (
            <p className="text-xs text-[#5E2B31] bg-[#EAE0E1] border border-[#C8B7BA] rounded-xl px-4 py-3">
              แมตช์นี้มอบหมายให้กรรมการท่านอื่นรับผิดชอบ ({match.refereeName || 'กรรมการประจำสนาม'})
            </p>
          )}

          {/* Match Status Action Bar for Staff */}
          {allowScoringNow && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
              {match.status === 'UPCOMING' && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleStartLive()}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[44px] px-4 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  เริ่มการแข่งขัน
                </button>
              )}

              {!confirmFinish ? (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => setConfirmFinish(true)}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] sm:min-h-[44px] px-4 rounded-xl bg-[#5E2B31] hover:bg-[#4D2227] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  จบการแข่งขันและสรุปผล
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 bg-[#EAE0E1] border border-[#C8B7BA] rounded-xl p-2.5">
                  <span className="text-xs font-semibold text-[#221718] px-1 w-full sm:w-auto">
                    ยืนยันปิดผลและรวมแต้มให้ทีม?
                  </span>
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => void handleFinalize()}
                    className="flex-1 sm:flex-none min-h-[42px] px-4 rounded-lg bg-[#94262E] text-white text-xs font-semibold hover:bg-[#762027] cursor-pointer"
                  >
                    ยืนยันสรุปผล
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFinish(false)}
                    className="flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-lg text-[#4A3A3D] text-xs hover:bg-[#F3ECEC] border border-[#C8B7BA] cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                </div>
              )}

              {isAdmin && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleCancelMatch()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[46px] sm:min-h-[44px] px-3.5 rounded-xl border border-[#C8B7BA] text-[#544346] hover:bg-[#EAE0E1] hover:text-[#762027] text-sm font-medium transition-colors cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  ยกเลิกแมตช์
                </button>
              )}
            </div>
          )}

          <TeamRostersBlock match={match} rosters={rosters} />

          <ScoreAuditHistory
            refereeName={match.refereeName}
            logs={logs}
            loading={logsLoading}
          />

          {isAdmin && (
            <AdminMatchControls
              match={match}
              busyKey={busyKey}
              setBusyKey={setBusyKey}
              setFeedback={setFeedback}
              confirmReopen={confirmReopen}
              setConfirmReopen={setConfirmReopen}
              confirmDelete={confirmDelete}
              setConfirmDelete={setConfirmDelete}
              onDelete={handleDelete}
            />
          )}
        </div>
      </div>
    </div>
  );
}
