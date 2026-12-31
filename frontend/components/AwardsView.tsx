import { useMemo } from 'react';
import { ArrowLeft, Award as AwardIcon, Medal, Trophy } from 'lucide-react';
import { getTeamMeta } from '../lib/teamMeta.ts';
import { TeamBadge } from './TeamBadge.tsx';
import {
  filterAwardsByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from '../lib/categoryScope.ts';
import {
  AWARD_TYPE_LABELS,
  getCategoryShortScope,
  type AppTab,
  type Award,
  type AwardType,
  type Competition,
} from '../types.ts';

interface AwardsViewProps {
  competitions: Competition[];
  awards: Award[];
  selectedCategory: string;
  onNavigateTab: (tab: AppTab) => void;
}

const AWARD_COLOR: Record<AwardType, string> = {
  GOLD: 'text-[#7D5314]',
  SILVER: 'text-[#544346]',
  BRONZE: 'text-[#7C3F23]',
  CHAMPION: 'text-[#94262E]',
  SPECIAL: 'text-[#753E48]',
};

export function AwardsView({
  competitions,
  awards,
  selectedCategory,
  onNavigateTab,
}: AwardsViewProps) {
  const effectiveCategory = normalizeSelectedCategory(selectedCategory);

  const compMap = useMemo(() => {
    const map = new Map<string, Competition>();
    for (const c of competitions) map.set(c.id, c);
    return map;
  }, [competitions]);

  const filteredAwards = useMemo(
    () => filterAwardsByCategory(awards, competitions, effectiveCategory),
    [awards, competitions, effectiveCategory],
  );

  const medalTable = useMemo(() => {
    const tally = new Map<
      string,
      { teamId: string; teamName: string; teamColor: string; gold: number; silver: number; bronze: number; other: number }
    >();
    for (const a of filteredAwards) {
      const curr = tally.get(a.teamId) || {
        teamId: a.teamId,
        teamName: a.teamName,
        teamColor: a.teamColor,
        gold: 0,
        silver: 0,
        bronze: 0,
        other: 0,
      };
      if (a.awardType === 'GOLD') curr.gold += 1;
      else if (a.awardType === 'SILVER') curr.silver += 1;
      else if (a.awardType === 'BRONZE') curr.bronze += 1;
      else curr.other += 1;
      tally.set(a.teamId, curr);
    }
    return Array.from(tally.values()).sort(
      (a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || b.other - a.other,
    );
  }, [filteredAwards]);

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
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#221718] leading-tight">
            ผลรางวัลและเหรียญรางวัล
          </h1>
          <p className="text-xs sm:text-sm font-medium text-[#5E2B31] mt-0.5 truncate">
            {scopeLabel}
            <span aria-hidden="true" className="mx-1.5 text-[#D6BFC3]">·</span>
            <span className="font-normal text-[#665256]">สรุปเหรียญทอง เงิน ทองแดง และรางวัลพิเศษ</span>
          </p>
        </div>
      </header>

      {filteredAwards.length === 0 ? (
        <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center">
          <Trophy className="w-8 h-8 text-[#D8C2C6] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#221718]">ยังไม่มีการประกาศผลรางวัลในระดับนี้</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[390px_1fr] gap-5 items-start">
          {/* Medal Tally Table */}
          {medalTable.length > 0 && (
            <section className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl overflow-hidden xl:sticky xl:top-20">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#D3C4C6] flex items-center gap-2">
                <Medal className="w-4 h-4 text-[#94262E]" />
                <h2 className="text-sm font-bold text-[#221718]">ตารางสรุปเหรียญรางวัล</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#D3C4C6] bg-[#EAE0E1] text-xs font-semibold text-[#5E2B31]">
                      <th className="py-2.5 pl-4 pr-2">ทีม</th>
                      <th className="py-2.5 px-2 text-right text-[#7D5314] whitespace-nowrap">ทอง</th>
                      <th className="py-2.5 px-2 text-right text-[#544346] whitespace-nowrap">เงิน</th>
                      <th className="py-2.5 px-2 text-right text-[#7C3F23] whitespace-nowrap">ท.แดง</th>
                      <th className="py-2.5 pl-2 pr-4 text-right text-[#753E48] whitespace-nowrap">พิเศษ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DED3D4] text-sm">
                    {medalTable.map((row) => {
                      const meta = getTeamMeta(row.teamName, row.teamColor);
                      return (
                        <tr key={row.teamId}>
                          <td className="py-3 pl-4 pr-2 max-w-[175px]">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamBadge name={row.teamName} colorCode={row.teamColor} size="sm" />
                              <span className="font-semibold text-[#221718] truncate">{meta.shortName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-[#7D5314]">
                            {row.gold}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-[#544346]">
                            {row.silver}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-[#7C3F23]">
                            {row.bronze}
                          </td>
                          <td className="py-3 pl-2 pr-4 text-right font-mono tabular-nums text-[#753E48] font-semibold">
                            {row.other}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Clean Award Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredAwards.map((award) => {
              const meta = getTeamMeta(award.teamName, award.teamColor);
              const comp = compMap.get(award.competitionId);
              return (
                <article
                  key={award.id}
                  className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 sm:p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-2.5">
                      <span className={`font-semibold inline-flex items-center gap-1 whitespace-nowrap ${AWARD_COLOR[award.awardType]}`}>
                        <AwardIcon className="w-3.5 h-3.5" />
                        {AWARD_TYPE_LABELS[award.awardType]}
                      </span>
                      <span className="text-[#665256] truncate">
                        {award.sportName || 'รางวัลรวม'}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-bold text-[#221718] leading-snug">
                      {award.awardName}
                    </h3>
                    <p className="text-xs text-[#544346] mt-1">
                      {comp ? getCategoryShortScope(comp.categoryType) : award.competitionName}
                      <span aria-hidden="true" className="mx-1.5 text-[#D9C4C8]">·</span>
                      {award.competitionName}
                    </p>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-[#DED3D4] flex items-center gap-2 text-sm font-semibold min-w-0">
                    <TeamBadge name={award.teamName} colorCode={award.teamColor} size="sm" />
                    <span
                      className="truncate"
                      style={{ color: meta.readableTextColor }}
                    >
                      {meta.fullName}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
