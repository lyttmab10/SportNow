import { Users } from 'lucide-react';
import { getTeamMeta } from '../../lib/teamMeta.ts';
import type { Match, TeamAthlete } from '../../types.ts';
import { TeamBadge } from '../TeamBadge.tsx';

interface TeamRostersBlockProps {
  match: Match;
  rosters: Record<string, TeamAthlete[]>;
}

export function TeamRostersBlock({ match, rosters }: TeamRostersBlockProps) {
  if (Object.keys(rosters).length === 0) return null;

  return (
    <section>
      <div className="flex items-center gap-2 text-sm font-semibold text-[#221718] mb-3">
        <Users className="w-4 h-4 text-[#5E2B31]" />
        <h3>รายชื่อนักกีฬาในแมตช์</h3>
      </div>
      <div className="grid sm:grid-cols-2 gap-3.5">
        {match.participants.map((p) => {
          const members = rosters[p.teamId] || [];
          if (members.length === 0) return null;
          const meta = getTeamMeta(p.teamName, p.colorCode);
          return (
            <div key={p.teamId} className="border border-[#D3C4C6] rounded-xl p-3.5 bg-[#EAE0E1]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#221718] mb-2">
                <TeamBadge name={p.teamName} colorCode={p.colorCode} size="sm" />
                <span>{meta.shortName}</span>
              </div>
              <ul className="divide-y divide-[#EDE2E3] text-xs">
                {members.map((m) => (
                  <li key={m.id} className="py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[#221718]">{m.athleteName}</span>
                    <span className="text-[#544346] font-mono tabular-nums whitespace-nowrap">
                      {m.jerseyNumber ? `#${m.jerseyNumber}` : ''} {m.position}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
