import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  createAward,
  deleteAward,
  updateAward,
} from '../../../backend/sportsService.ts';
import { TeamBadge } from '../TeamBadge.tsx';
import { getCleanTeamLevelLabel } from '../../lib/teamFilter.ts';
import { getTeamMeta } from '../../lib/teamMeta.ts';
import {
  AWARD_TYPE_LABELS,
  type Award,
  type AwardType,
  type Competition,
  type Sport,
  type Team,
} from '../../types.ts';
import { inputCls, ManageSectionHeader } from './manageShared.tsx';

interface AwardsSectionProps {
  uid: string;
  canManage: boolean;
  isAdmin: boolean;
  busy: boolean;
  openForm: boolean;
  setOpenForm: React.Dispatch<React.SetStateAction<boolean>>;
  activeCategoryLabel: string;
  competitions: Competition[];
  filteredCompetitions: Competition[];
  sports: Sport[];
  teams: Team[];
  filteredAwards: Award[];
  compMap: Map<string, Competition>;
  runAction: (fn: () => Promise<void>, successText: string, closeForm?: boolean) => Promise<void>;
}

export function AwardsSection({
  uid,
  canManage,
  isAdmin,
  busy,
  openForm,
  setOpenForm,
  activeCategoryLabel,
  competitions,
  filteredCompetitions,
  sports,
  teams,
  filteredAwards,
  compMap,
  runAction,
}: AwardsSectionProps) {
  const user = { uid };
  const [awardForm, setAwardForm] = useState({
    competitionId: filteredCompetitions[0]?.id || competitions[0]?.id || '',
    sportId: '',
    teamId: '',
    awardType: 'GOLD' as AwardType,
    awardName: '',
  });
  const [editingAwardId, setEditingAwardId] = useState<string | null>(null);
  const [editAwardForm, setEditAwardForm] = useState({
    awardType: 'GOLD' as AwardType,
    awardName: '',
    sportId: '',
  });

  useEffect(() => {
    const validCompIds = new Set(filteredCompetitions.map((c) => c.id));
    if (
      filteredCompetitions.length > 0 &&
      (!awardForm.competitionId || !validCompIds.has(awardForm.competitionId))
    ) {
      setAwardForm((f) => ({ ...f, competitionId: filteredCompetitions[0].id, teamId: '' }));
    } else if (filteredCompetitions.length === 0 && awardForm.competitionId) {
      setAwardForm((f) => ({ ...f, competitionId: '', teamId: '' }));
    }
  }, [filteredCompetitions, awardForm.competitionId]);

  const teamsForAwardComp = teams.filter((t) => t.competitionId === awardForm.competitionId);

  return (
    <div className="space-y-4">
              {<ManageSectionHeader title="ผลรางวัล" count={filteredAwards.length} unit="รางวัล" addLabel="เพิ่มรางวัล" scopeSuffix={activeCategoryLabel} openForm={openForm} onToggleForm={() => setOpenForm((v) => !v)} />}

              {openForm && (
                <form
                  className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl p-4 sm:p-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const comp = competitions.find((c) => c.id === awardForm.competitionId);
                    const team = teams.find((t) => t.id === awardForm.teamId);
                    const sport = sports.find((s) => s.id === awardForm.sportId) || null;
                    if (!comp || !team || !awardForm.awardName.trim()) return;
                    void runAction(
                      async () => {
                        await createAward(user.uid, {
                          competition: comp,
                          sport,
                          team,
                          awardType: awardForm.awardType,
                          awardName: awardForm.awardName,
                        });
                        setAwardForm((f) => ({ ...f, awardName: '' }));
                      },
                      'บันทึกรางวัลเรียบร้อยแล้ว',
                      true,
                    );
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">รายการแข่งขัน</label>
                      <select
                        required
                        value={awardForm.competitionId}
                        onChange={(e) => setAwardForm((f) => ({ ...f, competitionId: e.target.value, teamId: '' }))}
                        className={inputCls}
                      >
                        {filteredCompetitions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ทีมที่ได้รับรางวัล</label>
                      <select
                        required
                        value={awardForm.teamId}
                        onChange={(e) => setAwardForm((f) => ({ ...f, teamId: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">เลือกทีม</option>
                        {teamsForAwardComp.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ประเภทรางวัล</label>
                      <select
                        value={awardForm.awardType}
                        onChange={(e) => setAwardForm((f) => ({ ...f, awardType: e.target.value as AwardType }))}
                        className={inputCls}
                      >
                        {(['GOLD', 'SILVER', 'BRONZE', 'CHAMPION', 'SPECIAL'] as AwardType[]).map((at) => (
                          <option key={at} value={at}>
                            {AWARD_TYPE_LABELS[at]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชนิดกีฬา (ถ้ามี)</label>
                      <select
                        value={awardForm.sportId}
                        onChange={(e) => setAwardForm((f) => ({ ...f, sportId: e.target.value }))}
                        className={inputCls}
                      >
                        <option value="">รางวัลคะแนนรวม</option>
                        {sports.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชื่อรางวัล</label>
                    <input
                      required
                      maxLength={150}
                      value={awardForm.awardName}
                      onChange={(e) => setAwardForm((f) => ({ ...f, awardName: e.target.value }))}
                      placeholder="เช่น ชนะเลิศฟุตบอลชาย, กองเชียร์ยอดเยี่ยม"
                      className={inputCls}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenForm(false)}
                      className="min-h-[42px] px-4 rounded-xl border border-[#C8B7BA] text-xs sm:text-sm font-medium text-[#4A3A3D]"
                    >
                      ยกเลิก
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[42px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
                    >
                      บันทึกรางวัล
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl divide-y divide-[#DED3D4] overflow-hidden">
                {filteredAwards.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#4A3A3D]">ยังไม่มีการประกาศผลรางวัลในประเภทนี้</p>
                ) : (
                  filteredAwards.map((a) => (
                    <div key={a.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-xs text-[#544346]">
                            <span className="text-[#762027] font-semibold">{AWARD_TYPE_LABELS[a.awardType]}</span> ·{' '}
                            {a.sportName || 'คะแนนรวม'} · {a.teamName}
                          </div>
                          <div className="text-sm font-bold text-[#221718] truncate mt-0.5">{a.awardName}</div>
                        </div>
                        {canManage && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAwardId(editingAwardId === a.id ? null : a.id);
                                setEditAwardForm({
                                  awardType: a.awardType,
                                  awardName: a.awardName,
                                  sportId: a.sportId,
                                });
                              }}
                              aria-label={`แก้ไขรางวัล ${a.awardName}`}
                              className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-[#4A3A3D] hover:text-[#762027] hover:bg-[#EAE0E1]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction(() => deleteAward(a.id), 'ลบรางวัลแล้ว')}
                              aria-label={`ลบรางวัล ${a.awardName}`}
                              className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {canManage && editingAwardId === a.id && (
                        <form
                          className="pt-3 border-t border-[#D3C4C6] space-y-3"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!editAwardForm.awardName.trim()) return;
                            const chosenSport = sports.find((s) => s.id === editAwardForm.sportId);
                            void runAction(async () => {
                              await updateAward(a.id, {
                                awardType: editAwardForm.awardType,
                                awardName: editAwardForm.awardName,
                                sportId: chosenSport ? chosenSport.id : '',
                                sportName: chosenSport ? chosenSport.name : '',
                              });
                              setEditingAwardId(null);
                            }, 'อัปเดตรางวัลเรียบร้อยแล้ว');
                          }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">ประเภทรางวัล</label>
                              <select
                                value={editAwardForm.awardType}
                                onChange={(e) => setEditAwardForm((f) => ({ ...f, awardType: e.target.value as AwardType }))}
                                className={inputCls}
                              >
                                {(['GOLD', 'SILVER', 'BRONZE', 'CHAMPION', 'SPECIAL'] as AwardType[]).map((at) => (
                                  <option key={at} value={at}>
                                    {AWARD_TYPE_LABELS[at]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">ชนิดกีฬา (ถ้ามี)</label>
                              <select
                                value={editAwardForm.sportId}
                                onChange={(e) => setEditAwardForm((f) => ({ ...f, sportId: e.target.value }))}
                                className={inputCls}
                              >
                                <option value="">รางวัลคะแนนรวม</option>
                                {sports.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#544346] mb-1">ชื่อรางวัล</label>
                            <input
                              required
                              maxLength={150}
                              value={editAwardForm.awardName}
                              onChange={(e) => setEditAwardForm((f) => ({ ...f, awardName: e.target.value }))}
                              className={inputCls}
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingAwardId(null)}
                              className="min-h-[38px] px-4 rounded-xl border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D]"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={busy}
                              className="min-h-[38px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
                            >
                              บันทึกการแก้ไข
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ))
                )}
              </div>
    </div>
  );
}
