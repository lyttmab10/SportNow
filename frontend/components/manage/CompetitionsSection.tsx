import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  createCompetition,
  deleteCompetition,
  updateCompetition,
} from '../../../backend/sportsService.ts';
import { ALL_CATEGORIES } from '../../lib/categoryScope.ts';
import { getCleanTeamLevelLabel } from '../../lib/teamFilter.ts';
import { formatThaiDate, formatTodayIso } from '../../lib/validation.ts';
import { CATEGORY_PRESETS, getCategoryDisplayLabel, type Competition } from '../../types.ts';
import { inputCls, ManageSectionHeader } from './manageShared.tsx';

interface CompetitionsSectionProps {
  uid: string;
  isAdmin: boolean;
  busy: boolean;
  openForm: boolean;
  setOpenForm: React.Dispatch<React.SetStateAction<boolean>>;
  effectiveCategory: string;
  activeCategoryLabel: string;
  categoryOptions: string[];
  filteredCompetitions: Competition[];
  runAction: (fn: () => Promise<void>, successText: string, closeForm?: boolean) => Promise<void>;
}

export function CompetitionsSection({
  uid,
  isAdmin,
  busy,
  openForm,
  setOpenForm,
  effectiveCategory,
  activeCategoryLabel,
  categoryOptions,
  filteredCompetitions,
  runAction,
}: CompetitionsSectionProps) {
  const today = formatTodayIso();
  const user = { uid };
  const [compForm, setCompForm] = useState({
    name: '',
    categoryType: 'เฟื่องฟ้าเกมส์',
    description: '',
    startDate: today,
    endDate: today,
  });
  const [editingCompId, setEditingCompId] = useState<string | null>(null);
  const [editCompForm, setEditCompForm] = useState({
    name: '',
    categoryType: 'เฟื่องฟ้าเกมส์',
    description: '',
    startDate: today,
    endDate: today,
    isActive: true,
    coverImage: '',
  });

  useEffect(() => {
    if (effectiveCategory !== ALL_CATEGORIES) {
      setCompForm((f) => ({ ...f, categoryType: effectiveCategory }));
    }
  }, [effectiveCategory]);

  return (
    <div className="space-y-4">
              {<ManageSectionHeader title="ประเภทการแข่ง" count={filteredCompetitions.length} unit="รายการ" addLabel="เพิ่มรายการ" scopeSuffix={activeCategoryLabel} openForm={openForm} onToggleForm={() => setOpenForm((v) => !v)} />}

              {openForm && (
                <form
                  className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl p-4 sm:p-5 space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!compForm.name.trim()) return;
                    void runAction(
                      async () => {
                        await createCompetition(user.uid, { ...compForm, isActive: true });
                        setCompForm({
                          name: '',
                          categoryType:
                            effectiveCategory !== ALL_CATEGORIES ? effectiveCategory : 'เฟื่องฟ้าเกมส์',
                          description: '',
                          startDate: today,
                          endDate: today,
                        });
                      },
                      'เพิ่มรายการแข่งขันเรียบร้อยแล้ว',
                      true,
                    );
                  }}
                >
                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชื่อรายการแข่งขัน</label>
                    <input
                      required
                      maxLength={150}
                      value={compForm.name}
                      onChange={(e) => setCompForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="เช่น เฟื่องฟ้าเกมส์ ประจำปี 2569"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1.5">หมวดหมู่</label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {CATEGORY_PRESETS.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCompForm((f) => ({ ...f, categoryType: cat }))}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors ${
                            compForm.categoryType === cat
                              ? 'bg-[#94262E] text-white'
                              : 'bg-[#F8F1F2] text-[#5E2B31] hover:bg-[#EFE2E5]'
                          }`}
                        >
                          {getCategoryDisplayLabel(cat)}
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      maxLength={100}
                      value={compForm.categoryType}
                      onChange={(e) => setCompForm((f) => ({ ...f, categoryType: e.target.value }))}
                      placeholder="หรือพิมพ์หมวดหมู่เอง"
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">วันเริ่ม</label>
                      <input
                        type="date"
                        required
                        value={compForm.startDate}
                        onChange={(e) => setCompForm((f) => ({ ...f, startDate: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">วันสิ้นสุด</label>
                      <input
                        type="date"
                        required
                        value={compForm.endDate}
                        onChange={(e) => setCompForm((f) => ({ ...f, endDate: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A3A3D] mb-1">รายละเอียดเพิ่มเติม</label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={compForm.description}
                      onChange={(e) => setCompForm((f) => ({ ...f, description: e.target.value }))}
                      className="w-full p-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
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
                      บันทึกรายการ
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl divide-y divide-[#DED3D4] overflow-hidden">
                {filteredCompetitions.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#4A3A3D]">ยังไม่มีรายการแข่งขันในประเภทนี้</p>
                ) : (
                  filteredCompetitions.map((c) => (
                    <div key={c.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-xs text-[#762027] font-medium">
                            {c.categoryType} · <span className="text-[#665256] font-normal">{formatThaiDate(c.startDate)}</span>
                          </div>
                          <div className="text-sm font-bold text-[#221718] truncate mt-0.5">{c.name}</div>
                          {c.description && <p className="text-xs text-[#544346] truncate mt-0.5">{c.description}</p>}
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCompId(editingCompId === c.id ? null : c.id);
                                setEditCompForm({
                                  name: c.name,
                                  categoryType: c.categoryType,
                                  description: c.description,
                                  startDate: c.startDate,
                                  endDate: c.endDate,
                                  isActive: c.isActive,
                                  coverImage: c.coverImage || '',
                                });
                              }}
                              aria-label={`แก้ไข ${c.name}`}
                              className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-medium text-[#4A3A3D] hover:text-[#762027] hover:bg-[#EAE0E1]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction(() => deleteCompetition(c.id), 'ลบรายการแข่งขันแล้ว')}
                              aria-label={`ลบ ${c.name}`}
                              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {editingCompId === c.id && (
                        <form
                          className="pt-3 border-t border-[#D3C4C6] space-y-3"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!editCompForm.name.trim()) return;
                            void runAction(async () => {
                              await updateCompetition(c.id, editCompForm);
                              setEditingCompId(null);
                            }, 'อัปเดตรายการแข่งขันเรียบร้อยแล้ว');
                          }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">ชื่อรายการ</label>
                              <input
                                required
                                maxLength={150}
                                value={editCompForm.name}
                                onChange={(e) => setEditCompForm((f) => ({ ...f, name: e.target.value }))}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">หมวดหมู่</label>
                              <select
                                value={editCompForm.categoryType}
                                onChange={(e) => setEditCompForm((f) => ({ ...f, categoryType: e.target.value }))}
                                className={inputCls}
                              >
                                {CATEGORY_PRESETS.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {getCategoryDisplayLabel(cat)}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">วันเริ่ม</label>
                              <input
                                type="date"
                                required
                                value={editCompForm.startDate}
                                onChange={(e) => setEditCompForm((f) => ({ ...f, startDate: e.target.value }))}
                                className={inputCls}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#544346] mb-1">วันสิ้นสุด</label>
                              <input
                                type="date"
                                required
                                value={editCompForm.endDate}
                                onChange={(e) => setEditCompForm((f) => ({ ...f, endDate: e.target.value }))}
                                className={inputCls}
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#544346] mb-1">รายละเอียด</label>
                            <textarea
                              rows={2}
                              maxLength={500}
                              value={editCompForm.description}
                              onChange={(e) => setEditCompForm((f) => ({ ...f, description: e.target.value }))}
                              className="w-full p-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCompId(null)}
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
