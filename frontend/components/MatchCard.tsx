import {
  MATCH_STATUS_LABELS,
  RESULT_LABELS,
  type Match,
} from '../types.ts';
import { getSportRule } from '../lib/sportRules.ts';
import { formatThaiDate } from '../lib/validation.ts';
import { getTeamMeta, splitTeamDisplayName as splitName } from '../lib/teamMeta.ts';
import { TeamBadge } from './TeamBadge.tsx';

export const splitTeamDisplayName = splitName;

interface MatchCardProps {
  match: Match;
  onSelect: (match: Match) => void;
  showDate?: boolean;
  canScoreCue?: boolean;
}

export function MatchCard({
  match,
  onSelect,
  showDate = false,
  canScoreCue = false,
}: MatchCardProps) {
  const isLive = match.status === 'LIVE';
  const isFinished = match.status === 'FINISHED';
  const isCancelled = match.status === 'CANCELLED';
  const isUpcoming = match.status === 'UPCOMING';
  const isMultiTeam = match.participants.length > 2;

  const rule = getSportRule(match.sportName, match.scoreType);
  const periodLabel =
    match.scoreType === 'POINTS' &&
    isLive &&
    match.currentPeriod &&
    rule.periods[match.currentPeriod - 1]
      ? rule.periods[match.currentPeriod - 1]
      : null;

  const activeSet =
    match.scoreType === 'SETS' && !isMultiTeam && match.setScores
      ? match.setScores.find((s) => !s.winnerTeamId) ?? null
      : null;

  const completedSets =
    match.scoreType === 'SETS' && !isMultiTeam && match.setScores
      ? match.setScores.filter(
          (s) => s.winnerTeamId || s.homeScore > 0 || s.awayScore > 0,
        )
      : [];

  // Quiet unboxed right-side status text
  const statusText = isLive
    ? periodLabel || (activeSet ? `เซ็ต ${activeSet.setNumber}` : 'กำลังแข่ง')
    : isFinished
      ? 'จบแล้ว'
      : isCancelled
        ? 'ยกเลิก'
        : `${match.startTime} น.`;

  const statusColorCls = isLive
    ? 'text-[#94262E] font-bold'
    : isFinished
      ? 'text-[#5E2B31] font-semibold'
      : isCancelled
        ? 'text-[#665256] font-medium'
        : 'text-[#4A3A3D] font-semibold';

  const home = match.participants[0];
  const away = match.participants[1];

  const hasResultOrScore = isLive || isFinished;
  const homeLeads = !isMultiTeam && home && away && hasResultOrScore && home.score > away.score;
  const awayLeads = !isMultiTeam && home && away && hasResultOrScore && away.score > home.score;

  // Concise single-line outcome summary
  let summaryText = '';
  let summaryCls = 'text-[#544346]';

  if (!isMultiTeam && home && away) {
    const homeMeta = getTeamMeta(home.teamName, home.colorCode);
    const awayMeta = getTeamMeta(away.teamName, away.colorCode);
    if (isCancelled) {
      summaryText = 'ยกเลิกการแข่งขัน';
      summaryCls = 'text-[#665256]';
    } else if (isUpcoming) {
      summaryText = canScoreCue
        ? 'แตะเพื่อจดคะแนน'
        : showDate
          ? formatThaiDate(match.matchDate)
          : `เริ่ม ${match.startTime} น.`;
      summaryCls = canScoreCue ? 'text-[#94262E] font-semibold' : 'text-[#665256]';
    } else if (home.score === away.score) {
      summaryText = 'เสมอกัน';
      summaryCls = 'text-[#4A3A3D] font-semibold';
    } else {
      const leaderMeta = homeLeads ? homeMeta : awayMeta;
      const diff = Math.abs(home.score - away.score);
      if (match.scoreType === 'SETS') {
        summaryText = isFinished
          ? `${leaderMeta.shortName} ชนะ ${Math.max(home.score, away.score)}–${Math.min(home.score, away.score)}`
          : `${leaderMeta.shortName} นำ ${diff} เซ็ต`;
      } else {
        summaryText = isFinished
          ? `${leaderMeta.shortName} ชนะ ${diff} ${match.sportUnit}`
          : `${leaderMeta.shortName} นำ ${diff} ${match.sportUnit}`;
      }
      summaryCls = isLive ? 'text-[#94262E] font-semibold' : 'text-[#5E2B31] font-semibold';
    }
  } else if (isMultiTeam) {
    const sorted = [...match.participants].sort((a, b) =>
      match.scoreType === 'TIME' ? a.score - b.score : b.score - a.score,
    );
    const first = sorted[0];
    if (first && hasResultOrScore) {
      const firstMeta = getTeamMeta(first.teamName, first.colorCode);
      summaryText =
        match.scoreType === 'TIME'
          ? `อันดับ 1 ${firstMeta.shortName}`
          : `${firstMeta.shortName} นำ`;
      summaryCls = 'text-[#94262E] font-semibold';
    } else {
      summaryText = `${match.participants.length} ทีมแข่งขัน`;
      summaryCls = 'text-[#665256]';
    }
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className="w-full text-left bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 sm:p-5 hover:border-[#BDA8AB] hover:shadow-[0_4px_14px_rgba(35,26,27,0.05)] active:scale-[0.99] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E]/50 cursor-pointer flex flex-col justify-between gap-3"
    >
      {/* Top Meta Line (clean unboxed text with · separator) */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="text-[#544346] truncate min-w-0">
          <span className="font-semibold text-[#221718]">{match.sportName}</span>
          {match.roundName && (
            <>
              <span aria-hidden="true" className="mx-1.5 text-[#D6BFC3]">·</span>
              <span>{match.roundName}</span>
            </>
          )}
        </div>

        <span className={`inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap shrink-0 ${statusColorCls}`}>
          {isLive && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#94262E] animate-pulse shrink-0"
              aria-hidden="true"
            />
          )}
          {statusText}
        </span>
      </div>

      {/* Stacked Broadcast Scoreboard (full-width names, zero mobile truncation) */}
      {isMultiTeam ? (
        <div className="space-y-2 py-0.5">
          {[...match.participants]
            .sort((a, b) => (match.scoreType === 'TIME' ? a.score - b.score : b.score - a.score))
            .map((p, idx) => {
              const meta = getTeamMeta(p.teamName, p.colorCode);
              const isLeader = hasResultOrScore && idx === 0;
              return (
                <div key={p.teamId} className="flex items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono tabular-nums text-xs text-[#665256] w-4 shrink-0 font-semibold">
                      {idx + 1}
                    </span>
                    <TeamBadge name={p.teamName} colorCode={p.colorCode} size="sm" />
                    <span
                      className={`text-sm sm:text-[15px] truncate ${
                        isLeader ? 'font-bold text-[#221718]' : 'font-medium text-[#4A3A3D]'
                      }`}
                    >
                      {meta.shortName}
                    </span>
                    {isFinished && p.result !== 'PENDING' && (
                      <span
                        className={`text-xs font-medium whitespace-nowrap ${
                          p.result === 'WIN' ? 'text-[#762027]' : 'text-[#665256]'
                        }`}
                      >
                        {RESULT_LABELS[p.result]}
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-mono tabular-nums text-base sm:text-lg shrink-0 ${
                      isLeader ? 'font-bold text-[#94262E]' : 'font-semibold text-[#4A3A3D]'
                    }`}
                  >
                    {p.score}{' '}
                    <span className="text-xs font-normal text-[#665256]">{match.sportUnit}</span>
                  </span>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {[
            { team: home, leads: Boolean(homeLeads), trails: Boolean(awayLeads) },
            { team: away, leads: Boolean(awayLeads), trails: Boolean(homeLeads) },
          ].map(({ team, leads, trails }, i) => {
            if (!team) return null;
            const meta = getTeamMeta(team.teamName, team.colorCode);
            const nameCls = leads
              ? 'font-bold text-[#221718]'
              : trails
                ? 'font-medium text-[#544346]'
                : 'font-semibold text-[#221718]';
            const scoreCls = leads
              ? 'font-bold text-[#94262E]'
              : trails
                ? 'font-semibold text-[#665256]'
                : 'font-bold text-[#221718]';

            return (
              <div
                key={team.teamId || i}
                className="flex items-center justify-between gap-3 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamBadge name={team.teamName} colorCode={team.colorCode} size="sm" />
                  <span className={`text-[15px] sm:text-base leading-snug truncate ${nameCls}`}>
                    {meta.shortName}
                  </span>
                </div>

                {isUpcoming ? (
                  <span className="font-mono tabular-nums text-lg text-[#C9B6BA] shrink-0">–</span>
                ) : (
                  <span className={`font-mono tabular-nums text-2xl leading-none shrink-0 ${scoreCls}`}>
                    {team.score}
                  </span>
                )}
              </div>
            );
          })}

          {completedSets.length > 0 && (
            <div className="pt-0.5 text-xs font-mono tabular-nums text-[#544346] truncate">
              {completedSets.map((s, idx) => (
                <span key={s.setNumber}>
                  {idx > 0 && <span className="mx-1.5 text-[#D6BFC3]">·</span>}
                  <span className={isLive && !s.winnerTeamId ? 'text-[#94262E] font-semibold' : ''}>
                    S{s.setNumber} {s.homeScore}–{s.awayScore}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Calm Footer */}
      <div className="pt-2.5 border-t border-[#DED3D4] flex items-center justify-between gap-3 text-xs">
        <span className="text-[#665256] truncate min-w-0">
          {showDate && !isUpcoming && (
            <>
              <span>{formatThaiDate(match.matchDate)}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
            </>
          )}
          <span>{match.venue}</span>
        </span>

        <span className={`whitespace-nowrap shrink-0 ${summaryCls}`}>
          {summaryText || MATCH_STATUS_LABELS[match.status]}
        </span>
      </div>
    </button>
  );
}
