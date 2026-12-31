import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  createSport,
  deleteSport,
  updateSport,
} from '../../../backend/sportsService.ts';
import { SCORE_TYPE_LABELS, type ScoreType, type Sport } from '../../types.ts';
import { inputCls, ManageSectionHeader } from './manageShared.tsx';

interface SportsSectionProps {
  uid: string;
  isAdmin: boolean;
  busy: boolean;
  openForm: boolean;
  setOpenForm: React.Dispatch<React.SetStateAction<boolean>>;
  sports: Sport[];
  runAction: (fn: () => Promise<void>, successText: string, closeForm?: boolean) => Promise<void>;
}

export function SportsSection({
  uid,
  isAdmin,
  busy,
  openForm,
  setOpenForm,
  sports,
  runAction,
}: SportsSectionProps) {
  const user = { uid };
  const [sportForm, setSportForm] = useState({
    name: '',
    scoreType: 'POINTS' as ScoreType,
    teamSize: 5,
    unit: 'แต้ม',
  });
  const [editingSportId, setEditingSportId] = useState<string | null>(null);
  const [editSportForm, setEditSportForm] = useState({
    name: '',
    scoreType: 'POINTS' as ScoreType,
    teamSize: 5,
    unit: 'แต้ม',
  });

  return (
    <div className="space-y-4">
              {<ManageSectionHeader title="ชนิดกีฬา" count={sports.length} unit="กีฬา" addLabel="เพิ่มกีฬา" openForm={openForm} onToggleForm={() => setOpenForm((v) => !v)} />}

              {openForm && (
                <form
                  className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl p-4 sm:p-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!sportForm.name.trim()) return;
                    void runAction(
                      async () => {
                        await createSport(user.uid, sportForm);
                        setSportForm({ name: '', scoreType: 'POINTS', teamSize: 5, unit: 'แต้ม' });
                      },
                      'เพิ่มชนิดกีฬาเรียบร้อยแล้ว',
                      true,
                    );
                  }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชื่อกีฬา</label>
                      <input
                        required
                        maxLength={100}
                        value={sportForm.name}
                        onChange={(e) => setSportForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="เช่น ฟุตซอล, ตะกร้อ, วิ่ง 100 ม."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">รูปแบบการคิดคะแนน</label>
                      <select
                        value={sportForm.scoreType}
                        onChange={(e) => setSportForm((f) => ({ ...f, scoreType: e.target.value as ScoreType }))}
                        className={inputCls}
                      >
                        {(['POINTS', 'SETS', 'TIME'] as ScoreType[]).map((st) => (
                          <option key={st} value={st}>
                            {SCORE_TYPE_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ผู้เล่นต่อทีม</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        required
                        value={sportForm.teamSize}
                        onChange={(e) => setSportForm((f) => ({ ...f, teamSize: Number(e.target.value) || 1 }))}
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">หน่วยวัดคะแนน</label>
                      <input
                        required
                        maxLength={50}
                        value={sportForm.unit}
                        onChange={(e) => setSportForm((f) => ({ ...f, unit: e.target.value }))}
                        placeholder="ประตู / แต้ม / วินาที"
                        className={inputCls}
                      />
                    </div>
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
                      บันทึกกีฬา
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl divide-y divide-[#DED3D4] overflow-hidden">
                {sports.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#4A3A3D]">ยังไม่มีชนิดกีฬา</p>
                ) : (
                  sports.map((s) => (
                    <div key={s.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#221718] truncate">{s.name}</div>
                          <div className="text-xs text-[#544346] mt-0.5">
                            {SCORE_TYPE_LABELS[s.scoreType]} · {s.unit} · {s.teamSize} คน/ทีม
                          </div>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSportId(editingSportId === s.id ? null : s.id);
                                setEditSportForm({
                                  name: s.name,
                                  scoreType: s.scoreType,
                                  teamSize: s.teamSize,
                                  unit: s.unit,
                                });
                              }}
                              aria-label={`แก้ไข ${s.name}`}
                              className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-medium text-[#4A3A3D] hover:text-[#762027] hover:bg-[#EAE0E1]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction(() => deleteSport(s.id), 'ลบชนิดกีฬาแล้ว')}
                              aria-label={`ลบ ${s.name}`}
                              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {editingSportId === s.id && (
                        <form
                          className="pt-3 border-t border-[#D3C4C6] space-y-3"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!editSportForm.name.trim()) return;
                            void runAction(async () => {
                              await updateSport(s.id, editSportForm);
                              setEditingSportId(null);
                            }, 'อัปเดตชนิดกีฬาเรียบร้อยแล้ว');
                          }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">ชื่อกีฬา</label>
                              <input
                                required
                                maxLength={100}
                                value={editSportForm.name}
                                onChange={(e) => setEditSportForm((f) => ({ ...f, name: e.target.value }))}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">รูปแบบการคิดคะแนน</label>
                              <select
                                value={editSportForm.scoreType}
                                onChange={(e) => setEditSportForm((f) => ({ ...f, scoreType: e.target.value as ScoreType }))}
                                className={inputCls}
                              >
                                {(['POINTS', 'SETS', 'TIME'] as ScoreType[]).map((st) => (
                                  <option key={st} value={st}>
                                    {SCORE_TYPE_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">ผู้เล่นต่อทีม</label>
                              <input
                                type="number"
                                min={1}
                                max={50}
                                required
                                value={editSportForm.teamSize}
                                onChange={(e) => setEditSportForm((f) => ({ ...f, teamSize: Number(e.target.value) || 1 }))}
                                className={`${inputCls} font-mono tabular-nums`}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">หน่วยวัดคะแนน</label>
                              <input
                                required
                                maxLength={50}
                                value={editSportForm.unit}
                                onChange={(e) => setEditSportForm((f) => ({ ...f, unit: e.target.value }))}
                                className={inputCls}
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingSportId(null)}
                              className="min-h-[40px] px-4 rounded-xl border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D]"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={busy}
                              className="min-h-[40px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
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
