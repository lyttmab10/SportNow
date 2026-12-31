import { createTeam } from '../../../backend/sportsService.ts';
import { getCleanTeamLevelLabel } from '../../lib/teamFilter.ts';
import type { Competition } from '../../types.ts';

const TEAM_COLORS = [
  '#DC2626',
  '#EC4899',
  '#FFFFFF',
  '#2563EB',
  '#EAB308',
  '#16A34A',
  '#1D4ED8',
  '#B45309',
  '#BE185D',
  '#15803D',
  '#7E22CE',
  '#991B1B',
];

const inputCls =
  'w-full min-h-[42px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]';

interface AddTeamFormProps {
  uid: string;
  busy: boolean;
  competitions: Competition[];
  newTeamForm: { competitionId: string; name: string; colorCode: string };
  setNewTeamForm: React.Dispatch<
    React.SetStateAction<{ competitionId: string; name: string; colorCode: string }>
  >;
  setShowAddTeam: (v: boolean) => void;
  setSelectedTeamId: (id: string) => void;
  runAction: (fn: () => Promise<void>, successText: string) => Promise<void>;
}

export function AddTeamForm({
  uid,
  busy,
  competitions,
  newTeamForm,
  setNewTeamForm,
  setShowAddTeam,
  setSelectedTeamId,
  runAction,
}: AddTeamFormProps) {
  return (
        <form
          className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl p-4 sm:p-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTeamForm.competitionId || !newTeamForm.name.trim()) return;
            void runAction(async () => {
              const newId = await createTeam(uid, newTeamForm);
              setNewTeamForm((f) => ({ ...f, name: '' }));
              setShowAddTeam(false);
              setSelectedTeamId(newId);
            }, 'เพิ่มทีมเรียบร้อยแล้ว');
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ประเภทการแข่งขัน</label>
              <select
                required
                value={newTeamForm.competitionId}
                onChange={(e) => setNewTeamForm((f) => ({ ...f, competitionId: e.target.value }))}
                className={inputCls}
              >
                <option value="">เลือกประเภท</option>
                {competitions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCleanTeamLevelLabel(c.categoryType)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชื่อทีม / คณะ</label>
              <input
                required
                maxLength={100}
                value={newTeamForm.name}
                onChange={(e) => setNewTeamForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="เช่น ครุศาสตร์, สีแดงทับทิม"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3A3D] mb-1.5">สีประจำทีม</label>
            <div className="flex flex-wrap items-center gap-2">
              {TEAM_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`เลือกสี ${color}`}
                  onClick={() => setNewTeamForm((f) => ({ ...f, colorCode: color }))}
                  className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                    newTeamForm.colorCode.toUpperCase() === color.toUpperCase()
                      ? 'border-[#221718] scale-110'
                      : color === '#FFFFFF'
                        ? 'border-[#CBD5E1]'
                        : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddTeam(false)}
              className="min-h-[40px] px-4 rounded-xl border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={busy || competitions.length === 0}
              className="min-h-[40px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
            >
              บันทึกทีม
            </button>
          </div>
        </form>
  );
}
