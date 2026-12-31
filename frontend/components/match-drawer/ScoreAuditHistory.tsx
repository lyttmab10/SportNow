import { History } from 'lucide-react';
import type { ScoreLog } from '../../types.ts';

interface ScoreAuditHistoryProps {
  refereeName?: string;
  logs: ScoreLog[];
  loading: boolean;
}

export function ScoreAuditHistory({ refereeName, logs, loading }: ScoreAuditHistoryProps) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#221718]">
          <History className="w-4 h-4 text-[#5E2B31]" />
          <h3>ประวัติการบันทึกคะแนน</h3>
        </div>
        {refereeName && <span className="text-xs text-[#544346]">กรรมการ: {refereeName}</span>}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-12 bg-[#EAE0E1] rounded-xl animate-pulse" />
          <div className="h-12 bg-[#EAE0E1] rounded-xl animate-pulse" />
        </div>
      ) : logs.length === 0 ? (
        <p className="text-sm text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl p-4 text-center">
          ยังไม่มีประวัติการบันทึกคะแนนสำหรับแมตช์นี้
        </p>
      ) : (
        <div className="divide-y divide-[#DED3D4] border border-[#D3C4C6] rounded-xl overflow-hidden">
          {logs.map((log) => (
            <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-[#F3ECEC]">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#221718] truncate">
                  {log.teamName}{' '}
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      log.scoreChange >= 0 ? 'text-[#762027]' : 'text-[#544346]'
                    }`}
                  >
                    {log.scoreChange >= 0 ? `+${log.scoreChange}` : log.scoreChange}
                  </span>
                </div>
                <div className="text-xs text-[#544346] truncate mt-0.5">
                  {log.note} · โดย {log.updatedByName}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono tabular-nums text-sm font-bold text-[#221718]">
                  รวม {log.currentScore}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#665256]">
                  {log.createdAt?.toDate
                    ? log.createdAt.toDate().toLocaleTimeString('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '--:--'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
