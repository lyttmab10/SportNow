import {
  ChevronDown,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteAthlete,
  removeAthleteFromTeam,
  updateAthlete,
  updateTeamAthlete,
} from '../../../backend/sportsService.ts';
import {
  CUSTOM_POSITION_VALUE,
  isPresetPositionForSport,
} from '../../lib/sportPositions.ts';
import {
  GENDER_LABELS,
  type Athlete,
  type Gender,
  type Sport,
  type TeamAthlete,
} from '../../types.ts';

const inputCls =
  'w-full min-h-[42px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]';

export interface EditMemberFormState {
  athleteName: string;
  jerseyNumber: string;
  sportId: string;
  position: string;
  customPosition: boolean;
  studentId: string;
  gender: Gender;
}

interface TeamRosterSectionProps {
  busy: boolean;
  isAdmin: boolean;
  selectedMeta: { shortName: string; fullName: string };
  currentRoster: TeamAthlete[];
  visibleRoster: TeamAthlete[];
  allMemberships: TeamAthlete[];
  sports: Sport[];
  sportById: Map<string, Sport>;
  athleteById: Map<string, Athlete>;
  rosterSportCounts: { unspecified: number; counts: Map<string, number> };
  rosterPositionOptions: { value: string; count: number }[];
  selectedFilterSport: Sport | null;
  loadingRoster: boolean;
  hasActiveRosterFilter: boolean;
  activeRosterFilterCount: number;
  memberSearch: string;
  setMemberSearch: (v: string) => void;
  memberSportFilter: string;
  setMemberSportFilter: (v: string) => void;
  memberGenderFilter: 'ALL' | Gender;
  setMemberGenderFilter: (v: 'ALL' | Gender) => void;
  memberPositionFilter: string;
  setMemberPositionFilter: (v: string) => void;
  showRosterFilters: boolean;
  setShowRosterFilters: React.Dispatch<React.SetStateAction<boolean>>;
  batchSportId: string;
  setBatchSportId: (v: string) => void;
  editingMemberId: string | null;
  setEditingMemberId: (v: string | null) => void;
  editMemberForm: EditMemberFormState;
  setEditMemberForm: React.Dispatch<React.SetStateAction<EditMemberFormState>>;
  editSelectedSport: Sport | null;
  editSportPositions: string[];
  runAction: (fn: () => Promise<void>, successText: string) => Promise<void>;
  refreshData: () => Promise<void>;
}

export function TeamRosterSection({
  busy,
  isAdmin,
  selectedMeta,
  currentRoster,
  visibleRoster,
  allMemberships,
  sports,
  sportById,
  athleteById,
  rosterSportCounts,
  rosterPositionOptions,
  selectedFilterSport,
  loadingRoster,
  hasActiveRosterFilter,
  activeRosterFilterCount,
  memberSearch,
  setMemberSearch,
  memberSportFilter,
  setMemberSportFilter,
  memberGenderFilter,
  setMemberGenderFilter,
  memberPositionFilter,
  setMemberPositionFilter,
  showRosterFilters,
  setShowRosterFilters,
  batchSportId,
  setBatchSportId,
  editingMemberId,
  setEditingMemberId,
  editMemberForm,
  setEditMemberForm,
  editSelectedSport,
  editSportPositions,
  runAction,
  refreshData,
}: TeamRosterSectionProps) {
  return (
              <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl overflow-hidden">
                <div className="px-4 py-3 bg-[#EAE0E1] border-b border-[#D3C4C6] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#5E2B31]">
                      รายชื่อนักกีฬาใน {selectedMeta.shortName} (
                      {hasActiveRosterFilter
                        ? `${visibleRoster.length} / ${currentRoster.length}`
                        : currentRoster.length}{' '}
                      คน)
                    </div>
                    <div className="flex items-center gap-2">
                      {hasActiveRosterFilter && (
                        <button
                          type="button"
                          onClick={() => {
                            setMemberSearch('');
                            setMemberSportFilter('ALL');
                            setMemberGenderFilter('ALL');
                            setMemberPositionFilter('ALL');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#94262E] hover:underline cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          ล้างตัวกรอง
                        </button>
                      )}
                      {currentRoster.length > 0 && (
                        <button
                          type="button"
                          aria-expanded={showRosterFilters}
                          aria-label="เปิดหรือปิดตัวกรองรายชื่อ"
                          onClick={() => setShowRosterFilters((v) => !v)}
                          className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                            showRosterFilters || hasActiveRosterFilter
                              ? 'bg-[#F3ECEC] text-[#762027] border-[#94262E]/40'
                              : 'bg-[#F3ECEC] text-[#544346] border-[#C8B7BA] hover:text-[#762027]'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>ตัวกรอง</span>
                          {activeRosterFilterCount > 0 && (
                            <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#94262E] text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                              {activeRosterFilterCount}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {currentRoster.length > 0 && showRosterFilters && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_170px_120px_180px] gap-2 pt-0.5">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#665256] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          placeholder="ค้นหาชื่อ เบอร์เสื้อ หรือรหัส..."
                          className="w-full min-h-[38px] pl-8 pr-3 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/30"
                        />
                      </div>

                      <div className="relative">
                        <select
                          value={memberSportFilter}
                          onChange={(e) => {
                            setMemberSportFilter(e.target.value);
                            setMemberPositionFilter('ALL');
                          }}
                          aria-label="กรองตามชนิดกีฬา"
                          className="w-full min-h-[38px] pl-3 pr-8 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/30 cursor-pointer"
                        >
                          <option value="ALL">ทุกกีฬา ({currentRoster.length})</option>
                          {sports.map((s) => {
                            const cnt = rosterSportCounts.counts.get(s.id) || 0;
                            return (
                              <option key={s.id} value={s.id}>
                                {cnt > 0 ? `${s.name} (${cnt})` : s.name}
                              </option>
                            );
                          })}
                          {rosterSportCounts.unspecified > 0 && (
                            <option value="UNSPECIFIED">
                              ไม่ระบุกีฬา ({rosterSportCounts.unspecified})
                            </option>
                          )}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <div className="relative">
                        <select
                          value={memberGenderFilter}
                          onChange={(e) => setMemberGenderFilter(e.target.value as 'ALL' | Gender)}
                          aria-label="กรองตามเพศ"
                          className="w-full min-h-[38px] pl-3 pr-8 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/30 cursor-pointer"
                        >
                          <option value="ALL">ทุกเพศ</option>
                          {(['MALE', 'FEMALE', 'OTHER'] as Gender[]).map((g) => (
                            <option key={g} value={g}>
                              {GENDER_LABELS[g]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>

                      <div className="relative">
                        <select
                          value={memberPositionFilter}
                          onChange={(e) => setMemberPositionFilter(e.target.value)}
                          disabled={!selectedFilterSport}
                          aria-label="กรองตามตำแหน่ง"
                          className="w-full min-h-[38px] pl-3 pr-8 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] appearance-none disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#94262E]/30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <option value="ALL">
                            {selectedFilterSport ? 'ทุกตำแหน่ง' : 'เลือกกีฬาก่อน'}
                          </option>
                          {rosterPositionOptions.map(({ value, count }) => (
                            <option key={value} value={value}>
                              {count > 0 ? `${value} (${count})` : value}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {isAdmin && memberSportFilter === 'UNSPECIFIED' && visibleRoster.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D3C4C6]">
                      <span className="text-[11px] font-semibold text-[#5E2B31]">
                        กำหนดกีฬาให้ทั้ง {visibleRoster.length} คนที่แสดง:
                      </span>
                      <div className="relative">
                        <select
                          value={batchSportId}
                          onChange={(e) => setBatchSportId(e.target.value)}
                          aria-label="เลือกกีฬาที่ต้องการกำหนด"
                          className="min-h-[34px] pl-2.5 pr-7 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-medium text-[#221718] appearance-none cursor-pointer"
                        >
                          <option value="">เลือกกีฬา...</option>
                          {sports.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <button
                        type="button"
                        disabled={busy || !batchSportId}
                        onClick={() => {
                          const targetSport = sportById.get(batchSportId);
                          if (!targetSport) return;
                          const targets = [...visibleRoster];
                          void runAction(async () => {
                            await Promise.all(
                              targets.map((m) =>
                                updateTeamAthlete(m.id, {
                                  athleteName: m.athleteName,
                                  jerseyNumber: m.jerseyNumber,
                                  position: m.position,
                                  sportId: targetSport.id,
                                  sportName: targetSport.name,
                                }),
                              ),
                            );
                            setMemberSportFilter(targetSport.id);
                            setBatchSportId('');
                            await refreshData();
                          }, `กำหนดกีฬา "${targetSport.name}" ให้ ${targets.length} คนเรียบร้อยแล้ว`);
                        }}
                        className="min-h-[34px] px-3 rounded-lg bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        บันทึกกีฬา
                      </button>
                    </div>
                  )}
                </div>

                {loadingRoster ? (
                  <div className="p-6 space-y-2.5">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-12 bg-[#EAE0E1] rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : visibleRoster.length === 0 ? (
                  <div className="p-8 text-center space-y-1">
                    <p className="text-sm font-medium text-[#221718]">
                      {currentRoster.length === 0
                        ? `ยังไม่มีรายชื่อนักกีฬาใน ${selectedMeta.shortName}`
                        : 'ไม่พบรายชื่อที่ตรงกับตัวกรอง'}
                    </p>
                    {currentRoster.length === 0 && (
                      <p className="text-xs text-[#544346]">
                        พิมพ์ชื่อด้านบนแล้วกด &ldquo;เพิ่มเข้าทีม&rdquo; เพื่อเริ่มได้ทันที
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#DED3D4]">
                    {visibleRoster.map((m) => {
                      const linkedAth = athleteById.get(m.athleteId);
                      const isEditing = editingMemberId === m.id;
                      return (
                        <div key={m.id} className="px-4 py-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-lg bg-[#EAE0E1] border border-[#D3C4C6] flex items-center justify-center font-mono tabular-nums text-xs font-bold text-[#762027] shrink-0">
                                {m.jerseyNumber ? `#${m.jerseyNumber}` : '—'}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#221718] truncate">
                                  {m.athleteName}
                                </div>
                                <div className="text-xs text-[#544346] truncate">
                                  {m.sportName && (
                                    <span className="font-semibold text-[#762027]">
                                      {m.sportName} ·{' '}
                                    </span>
                                  )}
                                  {m.position || 'ผู้เล่น'}
                                  {linkedAth?.studentId ? (
                                    <span className="font-mono tabular-nums ml-1.5">
                                      · {linkedAth.studentId}
                                    </span>
                                  ) : null}
                                  {linkedAth?.gender ? ` · ${GENDER_LABELS[linkedAth.gender]}` : ''}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const existingSport =
                                    (m.sportId && sportById.get(m.sportId)) ||
                                    sports.find((s) => s.name === m.sportName) ||
                                    null;
                                  const isCustom =
                                    Boolean(m.position) &&
                                    (!existingSport ||
                                      !isPresetPositionForSport(
                                        existingSport.name,
                                        m.position,
                                        existingSport.scoreType,
                                      ));
                                  setEditingMemberId(isEditing ? null : m.id);
                                  setEditMemberForm({
                                    athleteName: m.athleteName,
                                    jerseyNumber: m.jerseyNumber,
                                    sportId: existingSport?.id || '',
                                    position: m.position,
                                    customPosition: isCustom,
                                    studentId: linkedAth?.studentId || '',
                                    gender: linkedAth?.gender || 'MALE',
                                  });
                                }}
                                aria-label={`แก้ไข ${m.athleteName}`}
                                className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-[#4A3A3D] hover:text-[#762027] hover:bg-[#EAE0E1]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">แก้ไข</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await removeAthleteFromTeam(m.id);
                                    const hasOtherMembership = allMemberships.some(
                                      (other) => other.id !== m.id && other.athleteId === m.athleteId,
                                    );
                                    if (!hasOtherMembership) {
                                      await deleteAthlete(m.athleteId);
                                    }
                                    await refreshData();
                                  }, `นำ ${m.athleteName} ออกจาก ${selectedMeta.shortName} แล้ว`)
                                }
                                aria-label={`นำ ${m.athleteName} ออกจากทีม`}
                                className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#94262E] hover:bg-[#E8DCDE]"
                              >
                                นำออก
                              </button>
                            </div>
                          </div>

                          {isEditing && (
                            <form
                              className="pt-2.5 border-t border-[#D3C4C6] space-y-2.5"
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!editMemberForm.athleteName.trim()) return;
                                void runAction(async () => {
                                  await updateTeamAthlete(m.id, {
                                    athleteName: editMemberForm.athleteName,
                                    jerseyNumber: editMemberForm.jerseyNumber,
                                    position: editMemberForm.position,
                                    sportId: editSelectedSport?.id || '',
                                    sportName: editSelectedSport?.name || '',
                                  });
                                  if (linkedAth) {
                                    await updateAthlete(linkedAth.id, {
                                      fullName: editMemberForm.athleteName,
                                      studentId: editMemberForm.studentId,
                                      gender: editMemberForm.gender,
                                      department: linkedAth.department || selectedMeta.shortName,
                                    });
                                  }
                                  setEditingMemberId(null);
                                  await refreshData();
                                }, 'บันทึกการแก้ไขเรียบร้อยแล้ว');
                              }}
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-[1fr_92px] gap-2">
                                <input
                                  required
                                  maxLength={150}
                                  value={editMemberForm.athleteName}
                                  onChange={(e) =>
                                    setEditMemberForm((f) => ({ ...f, athleteName: e.target.value }))
                                  }
                                  placeholder="ชื่อ-นามสกุล"
                                  className={inputCls}
                                />
                                <input
                                  maxLength={10}
                                  value={editMemberForm.jerseyNumber}
                                  onChange={(e) =>
                                    setEditMemberForm((f) => ({ ...f, jerseyNumber: e.target.value }))
                                  }
                                  placeholder="เบอร์"
                                  className={`${inputCls} font-mono tabular-nums`}
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div className="relative">
                                  <select
                                    value={editMemberForm.sportId}
                                    onChange={(e) => {
                                      const nextSportId = e.target.value;
                                      const nextSport = sportById.get(nextSportId);
                                      setEditMemberForm((f) => {
                                        const keepPos =
                                          nextSport &&
                                          isPresetPositionForSport(
                                            nextSport.name,
                                            f.position,
                                            nextSport.scoreType,
                                          );
                                        return {
                                          ...f,
                                          sportId: nextSportId,
                                          position: keepPos ? f.position : '',
                                          customPosition: false,
                                        };
                                      });
                                    }}
                                    aria-label="แก้ไขกีฬา"
                                    className={`${inputCls} appearance-none pr-9`}
                                  >
                                    <option value="">เลือกกีฬา...</option>
                                    {sports.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                                {editMemberForm.customPosition ? (
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      maxLength={50}
                                      value={editMemberForm.position}
                                      onChange={(e) =>
                                        setEditMemberForm((f) => ({
                                          ...f,
                                          position: e.target.value,
                                        }))
                                      }
                                      placeholder="พิมพ์ตำแหน่งเอง..."
                                      className={inputCls}
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditMemberForm((f) => ({
                                          ...f,
                                          position: '',
                                          customPosition: false,
                                        }))
                                      }
                                      aria-label="กลับไปเลือกตำแหน่งจากรายการ"
                                      className="min-h-[42px] px-2.5 rounded-xl border border-[#C8B7BA] text-[#544346] hover:bg-[#EAE0E1] shrink-0"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="relative">
                                    <select
                                      value={editMemberForm.position}
                                      disabled={!editSelectedSport}
                                      onChange={(e) => {
                                        if (e.target.value === CUSTOM_POSITION_VALUE) {
                                          setEditMemberForm((f) => ({
                                            ...f,
                                            position: '',
                                            customPosition: true,
                                          }));
                                        } else {
                                          setEditMemberForm((f) => ({
                                            ...f,
                                            position: e.target.value,
                                          }));
                                        }
                                      }}
                                      aria-label="แก้ไขตำแหน่ง"
                                      className={`${inputCls} appearance-none pr-9 disabled:opacity-60`}
                                    >
                                      <option value="">
                                        {editSelectedSport ? 'เลือกตำแหน่ง...' : 'เลือกกีฬาก่อน...'}
                                      </option>
                                      {editSportPositions.map((pos) => (
                                        <option key={pos} value={pos}>
                                          {pos}
                                        </option>
                                      ))}
                                      {editSelectedSport && (
                                        <option value={CUSTOM_POSITION_VALUE}>+ ระบุตำแหน่งเอง...</option>
                                      )}
                                    </select>
                                    <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>
                                )}
                              </div>
                              {linkedAth && (
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    maxLength={50}
                                    value={editMemberForm.studentId}
                                    onChange={(e) =>
                                      setEditMemberForm((f) => ({ ...f, studentId: e.target.value }))
                                    }
                                    placeholder="รหัสนักศึกษา"
                                    className={`${inputCls} font-mono tabular-nums`}
                                  />
                                  <select
                                    value={editMemberForm.gender}
                                    onChange={(e) =>
                                      setEditMemberForm((f) => ({
                                        ...f,
                                        gender: e.target.value as Gender,
                                      }))
                                    }
                                    className={inputCls}
                                  >
                                    {(['MALE', 'FEMALE', 'OTHER'] as Gender[]).map((g) => (
                                      <option key={g} value={g}>
                                        {GENDER_LABELS[g]}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingMemberId(null)}
                                  className="min-h-[36px] px-3.5 rounded-lg border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D]"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="submit"
                                  disabled={busy}
                                  className="min-h-[36px] px-4 rounded-lg bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
                                >
                                  บันทึก
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
  );
}
