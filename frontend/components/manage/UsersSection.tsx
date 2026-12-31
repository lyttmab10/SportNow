import { useMemo, useState } from 'react';
import { Check, ChevronDown, Eye, Search, Shield, Trophy, Users } from 'lucide-react';
import { isSuperAdminEmail, listAllUsers, updateUserRole } from '../../../backend/sportsService.ts';
import { ROLE_LABELS, USER_ROLES, type UserProfile, type UserRole } from '../../types.ts';
import { ManageSectionHeader, ROLE_DESCRIPTIONS } from './manageShared.tsx';

interface UsersSectionProps {
  currentUserUid: string;
  isSuperAdmin: boolean;
  busy: boolean;
  usersList: UserProfile[];
  usersLoading: boolean;
  setUsersList: React.Dispatch<React.SetStateAction<UserProfile[]>>;
  runAction: (fn: () => Promise<void>, successText: string, closeForm?: boolean) => Promise<void>;
}

export function UsersSection({
  currentUserUid,
  isSuperAdmin,
  busy,
  usersList,
  usersLoading,
  setUsersList,
  runAction,
}: UsersSectionProps) {
  const user = { uid: currentUserUid };
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [userSearch, setUserSearch] = useState<string>('');

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = { ADMIN: 0, REFEREE: 0, VIEWER: 0 };
    for (const u of usersList) {
      counts[u.role] = (counts[u.role] || 0) + 1;
    }
    return counts;
  }, [usersList]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList
      .filter((u) => {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (q) {
          const hay = `${u.fullName} ${u.email}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'th'));
  }, [usersList, roleFilter, userSearch]);

  return (
    <div className="space-y-4">
      <ManageSectionHeader
        title="ผู้ใช้ & สิทธิ์"
        count={filteredUsers.length}
        unit="บัญชี"
        scopeSuffix={isSuperAdmin ? "คุณเป็นผู้ดูแลสูงสุด" : "สิทธิ์แอดมิน"}
      />

              {/* Pick-first Role Filter Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {([
                  { value: 'ALL' as const, label: 'ทั้งหมด', count: usersList.length, icon: Users },
                  { value: 'ADMIN' as const, label: ROLE_LABELS.ADMIN, count: roleCounts.ADMIN, icon: Shield },
                  { value: 'REFEREE' as const, label: ROLE_LABELS.REFEREE, count: roleCounts.REFEREE, icon: Trophy },
                  { value: 'VIEWER' as const, label: ROLE_LABELS.VIEWER, count: roleCounts.VIEWER, icon: Eye },
                ]).map((opt) => {
                  const Icon = opt.icon;
                  const active = roleFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRoleFilter(opt.value)}
                      className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer active:scale-[0.99] ${
                        active
                          ? 'bg-[#94262E] border-[#94262E] text-white shadow-[0_2px_8px_rgba(184,50,59,0.2)]'
                          : 'bg-[#F3ECEC] border-[#D3C4C6] text-[#221718] hover:border-[#C2ADB0] hover:bg-[#EAE0E1]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white/90' : 'text-[#762027]'}`} />
                        <span
                          className={`font-mono tabular-nums text-lg font-extrabold leading-none ${
                            active ? 'text-white' : 'text-[#221718]'
                          }`}
                        >
                          {usersLoading ? '—' : opt.count}
                        </span>
                      </div>
                      <div className={`text-xs font-semibold mt-2 truncate ${active ? 'text-white' : 'text-[#4A3A3D]'}`}>
                        {opt.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Concise role permission note + search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {roleFilter !== 'ALL' ? (
                  <p className="text-xs text-[#544346] bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl px-3.5 py-2.5 flex-1">
                    <span className="font-semibold text-[#762027]">{ROLE_LABELS[roleFilter]}:</span>{' '}
                    {ROLE_DESCRIPTIONS[roleFilter]}
                  </p>
                ) : (
                  <p className="text-xs text-[#544346] px-0.5">
                    แตะเลือกสิทธิ์ด้านบนเพื่อแยกดูรายชื่อเฉพาะกลุ่ม
                  </p>
                )}

                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-[#A8868C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="ค้นหาชื่อหรืออีเมล..."
                    className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-[#F3ECEC] border border-[#C8B7BA] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40"
                  />
                </div>
              </div>

              {usersLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-[72px] bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl animate-pulse" />
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center text-sm text-[#544346]">
                  ไม่พบบัญชีผู้ใช้ในสิทธิ์ที่เลือก
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredUsers.map((u) => {
                    const isSelf = u.uid === user.uid;
                    const isTargetSuperAdmin = isSuperAdminEmail(u.email);
                    const cannotModifyTarget =
                      isSelf ||
                      isTargetSuperAdmin ||
                      (!isSuperAdmin && u.role === 'ADMIN');
                    const selectableRoles: readonly UserRole[] = isSuperAdmin
                      ? USER_ROLES
                      : USER_ROLES.filter((r) => r !== 'ADMIN');
                    return (
                      <div
                        key={u.uid}
                        className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 shadow-[0_1px_4px_rgba(35,26,27,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm sm:text-[15px] text-[#221718] truncate">
                              {u.fullName}
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md whitespace-nowrap ${
                                isTargetSuperAdmin
                                  ? 'bg-[#762027] text-white'
                                  : 'bg-[#E5DADC] text-[#762027]'
                              }`}
                            >
                              {isTargetSuperAdmin ? 'ผู้ดูแลสูงสุด' : ROLE_LABELS[u.role]}
                            </span>
                            {isSelf && (
                              <span className="text-[11px] font-medium text-[#665256] whitespace-nowrap">
                                (บัญชีของคุณ)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#544346] truncate">{u.email}</div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="relative flex-1 sm:flex-none sm:w-40">
                            <select
                              value={u.role}
                              disabled={busy || cannotModifyTarget}
                              aria-label={`สิทธิ์ของ ${u.fullName}`}
                              onChange={(e) => {
                                const nextRole = e.target.value as UserRole;
                                void runAction(async () => {
                                  await updateUserRole(u.uid, nextRole, u.isActive, u.fullName);
                                  setUsersList(await listAllUsers());
                                }, `อัปเดตสิทธิ์ของ ${u.fullName} เป็น ${ROLE_LABELS[nextRole]} แล้ว`);
                              }}
                              className="w-full min-h-[40px] pl-3 pr-8 rounded-xl border border-[#C8B7BA] text-xs font-semibold bg-[#F3ECEC] text-[#221718] appearance-none disabled:bg-[#EAE0E1] disabled:text-[#665256] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {isTargetSuperAdmin ? (
                                <option value="ADMIN">ผู้ดูแลสูงสุด</option>
                              ) : !isSuperAdmin && u.role === 'ADMIN' ? (
                                <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
                              ) : (
                                selectableRoles.map((r) => (
                                  <option key={r} value={r}>
                                    {ROLE_LABELS[r]}
                                  </option>
                                ))
                              )}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>

                          <button
                            type="button"
                            disabled={busy || cannotModifyTarget}
                            onClick={() =>
                              void runAction(async () => {
                                await updateUserRole(u.uid, u.role, !u.isActive, u.fullName);
                                setUsersList(await listAllUsers());
                              }, 'อัปเดตสถานะบัญชีแล้ว')
                            }
                            className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                              u.isActive
                                ? 'border-[#C8B7BA] text-[#5E2B31] bg-[#EAE0E1] hover:bg-[#DECED0]'
                                : 'border-[#C9AEB2] text-[#94262E] bg-[#E8DCDE] hover:bg-[#DFCCCE]'
                            }`}
                          >
                            {u.isActive ? 'เปิดใช้งาน' : 'ระงับชั่วคราว'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
    </div>
  );
}
