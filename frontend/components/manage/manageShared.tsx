import { Plus, X } from 'lucide-react';
import { formatSetLine } from '../../lib/sportRules.ts';
import type { Match, MatchStatus, UserRole } from '../../types.ts';

export type ManageSection =
  | 'scoring'
  | 'matches'
  | 'competitions'
  | 'sports'
  | 'teams'
  | 'awards'
  | 'users';

export type NoticeState = { type: 'ok' | 'error'; text: string } | null;

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN: 'เพิ่ม แก้ไข ลบ แมตช์ กีฬา ทีม นักกีฬา รางวัล และตั้งสิทธิ์ผู้ใช้ได้ทั้งหมด',
  REFEREE: 'จดคะแนนและปิดผลการแข่งขันได้เท่านั้น (ไม่สามารถแก้ไขข้อมูลรายการอื่นได้)',
  VIEWER: 'ดูผลคะแนนสด ตารางแข่งขัน คะแนนรวม และผลรางวัลได้อย่างเดียว',
};

export const inputCls =
  'w-full min-h-[44px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]';

export function getSetItems(m: Match): string[] {
  if (m.scoreType !== 'SETS' || !m.setScores) return [];
  return m.setScores
    .filter((s) => s.homeScore > 0 || s.awayScore > 0 || s.winnerTeamId)
    .map((s) => `S${s.setNumber} ${formatSetLine(s)}`);
}

export function getStatusPillStyle(status: MatchStatus): string {
  if (status === 'LIVE') return 'bg-[#E6D9DB] text-[#94262E]';
  if (status === 'FINISHED') return 'bg-[#E5DADC] text-[#762027]';
  if (status === 'CANCELLED') return 'bg-[#E4DCDD] text-[#665256]';
  return 'bg-[#E4DCDD] text-[#544346]';
}

export function ManageSectionHeader({
  title,
  count,
  unit,
  addLabel,
  scopeSuffix,
  openForm,
  onToggleForm,
}: {
  title: string;
  count: number;
  unit: string;
  addLabel?: string;
  scopeSuffix?: string;
  openForm?: boolean;
  onToggleForm?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#221718] truncate">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#544346] mt-0.5 flex items-center gap-1.5 min-w-0 truncate">
          <span className="font-mono tabular-nums shrink-0">
            {count} {unit}
          </span>
          {scopeSuffix && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#544346] truncate">{scopeSuffix}</span>
            </>
          )}
        </p>
      </div>
      {addLabel && onToggleForm && (
        <button
          type="button"
          onClick={onToggleForm}
          className={`inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors active:scale-[0.98] cursor-pointer ${
            openForm
              ? 'bg-[#EAE0E1] text-[#762027] border border-[#C8B7BA]'
              : 'bg-[#94262E] hover:bg-[#762027] text-white'
          }`}
        >
          {openForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{openForm ? 'ปิดฟอร์ม' : addLabel}</span>
        </button>
      )}
    </div>
  );
}
