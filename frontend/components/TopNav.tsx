import {
  Award,
  LogIn,
  LogOut,
  Radio,
  Settings2,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { APP_BRAND_NAME, APP_LOGO_IMAGE, ROLE_LABELS, type AppTab } from '../types.ts';

interface TopNavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  liveCount: number;
}

const DESKTOP_NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'home', label: 'หน้าแรก' },
  { id: 'live', label: 'ผลสด' },
  { id: 'schedule', label: 'ตารางแข่ง' },
  { id: 'standings', label: 'คะแนนรวม' },
  { id: 'awards', label: 'ผลรางวัล' },
  { id: 'manage', label: 'จัดการ' },
];

const MOBILE_NAV_ITEMS: { id: AppTab; label: string; icon: typeof Radio }[] = [
  { id: 'live', label: 'ผลสด', icon: Radio },
  { id: 'standings', label: 'คะแนนรวม', icon: Trophy },
  { id: 'awards', label: 'ผลรางวัล', icon: Award },
  { id: 'manage', label: 'จัดการ', icon: Settings2 },
];

export function TopNav({ activeTab, onTabChange, liveCount }: TopNavProps) {
  const { user, profile, role, canScore, isAdmin, isSuperAdmin, signingIn, loginWithGoogle, logout } = useAuth();

  const visibleDesktopItems = DESKTOP_NAV_ITEMS
    .filter((item) => item.id !== 'manage' || canScore)
    .map((item) =>
      item.id === 'manage' && !isAdmin ? { ...item, label: 'จดคะแนน' } : item,
    );

  const visibleMobileItems = MOBILE_NAV_ITEMS
    .filter((item) => item.id !== 'manage' || canScore)
    .map((item) =>
      item.id === 'manage' && !isAdmin ? { ...item, label: 'จดคะแนน' } : item,
    );

  const handleNavigate = (tab: AppTab) => {
    onTabChange(tab);
  };

  return (
    <>
      <header className="sticky top-0 z-40 pt-safe bg-[#EFE6E6]/95 backdrop-blur-md border-b border-[#D3C4C6]">
        <div className="max-w-6xl mx-auto h-[60px] md:h-[64px] px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 text-left min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E] rounded-xl shrink-0"
            title="กลับหน้าแรก"
          >
            <img
              src={APP_LOGO_IMAGE}
              alt={`${APP_BRAND_NAME} logo`}
              className="w-10 h-11 sm:w-11 sm:h-12 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(35,26,27,0.14)]"
            />
            <span className="leading-tight whitespace-nowrap">
              <span className="hidden sm:block text-[10px] font-medium text-[#654E52]">
                ระบบรายงานผลกีฬา
              </span>
              <span className="block text-base sm:text-lg font-extrabold tracking-wide text-[#762027]">
                {APP_BRAND_NAME}
              </span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-5 lg:gap-6" aria-label="เมนูหลัก">
            {visibleDesktopItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E] rounded-md ${
                    active ? 'text-[#762027] font-bold' : 'text-[#4A3A3D] hover:text-[#94262E]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'live' && liveCount > 0 && (
                    <span className="ml-1 font-mono tabular-nums text-xs text-[#94262E] font-bold">
                      ({liveCount})
                    </span>
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-[#94262E] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {user ? (
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              <span
                className="hidden sm:block text-right leading-tight max-w-[140px]"
                title={profile?.fullName || user.displayName || user.email || ''}
              >
                <span className="block text-xs font-bold text-[#221718] truncate">
                  {profile?.fullName || user.displayName || 'ผู้ใช้งาน'}
                </span>
                <span className="block text-[10px] font-medium text-[#753E48]">
                  {isSuperAdmin ? 'ผู้ดูแลสูงสุด' : ROLE_LABELS[role]}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="ออกจากระบบ"
                title="ออกจากระบบ"
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 rounded-full border border-[#C8B7BA] bg-[#F3ECEC] text-[#762027] text-xs font-semibold hover:bg-[#E5DADC] active:scale-95 transition-all shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E]"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">ออก</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void loginWithGoogle()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold active:scale-95 transition-all shrink-0 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E]"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{signingIn ? 'กำลังเข้า...' : 'เข้าสู่ระบบ'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="เมนูมือถือ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#EFE6E6]/95 backdrop-blur-md border-t border-[#D3C4C6] pb-safe px-2 pt-1.5"
      >
        <div className={`grid ${canScore ? 'grid-cols-4' : 'grid-cols-3'} gap-1 h-[56px]`}>
          {visibleMobileItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id || (item.id === 'live' && activeTab === 'schedule');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center rounded-xl min-h-[48px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#94262E] ${
                  active
                    ? 'bg-[#E3D6D8] text-[#762027]'
                    : 'text-[#665256] active:bg-[#EAE0E1]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
                  {item.id === 'live' && liveCount > 0 && (
                    <span
                      className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#94262E] text-white text-[9px] font-mono tabular-nums font-bold leading-none flex items-center justify-center"
                      aria-label={`กำลังแข่ง ${liveCount} คู่`}
                    >
                      {liveCount > 9 ? '9+' : liveCount}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] mt-1 leading-none whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
