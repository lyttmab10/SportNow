import {
  ArrowRight,
  LogIn,
  LogOut,
  Radio,
} from 'lucide-react';
import heroBannerImg from '../assets/images/arena_hero_dawn_1797785249713.jpg';
import { useAuth } from '../context/AuthContext.tsx';
import {
  APP_BRAND_NAME,
  APP_LOGO_IMAGE,
  CATEGORY_COVER_IMAGES,
  ROLE_LABELS,
  type AppTab,
} from '../types.ts';

interface HomePortalViewProps {
  liveCount: number;
  liveCategories: string[];
  onEnterCategory: (category: string) => void;
  onViewAllLive?: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

interface PortalCardConfig {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  image: string;
  imagePosition?: string;
  fallbackGradient: string;
  scrimClass: string;
  buttonBg: string;
  buttonBorder: string;
}

const PORTAL_CARDS: PortalCardConfig[] = [
  {
    id: 'school',
    category: 'เฟื่องฟ้าเกมส์',
    title: 'ภายในโรงเรียน',
    subtitle: 'เฟื่องฟ้าเกมส์',
    image: CATEGORY_COVER_IMAGES['เฟื่องฟ้าเกมส์'],
    imagePosition: 'object-center',
    fallbackGradient: 'from-[#4F3530] via-[#3A2322] to-[#1E1414]',
    scrimClass: 'bg-gradient-to-t from-[#1F1515]/92 via-[#2E1D1C]/48 to-transparent',
    buttonBg: 'bg-[#EFE6E6]/95 hover:bg-[#E4D8DA] text-[#762027]',
    buttonBorder: 'border-[#EFE6E6]',
  },
  {
    id: 'university',
    category: 'มหาลัยราชภัฏนครปฐม',
    title: 'ภายในมหาลัย',
    subtitle: 'มรภ.นครปฐม',
    image: CATEGORY_COVER_IMAGES['มหาลัยราชภัฏนครปฐม'],
    imagePosition: 'object-[50%_62%]',
    fallbackGradient: 'from-[#4F3B2E] via-[#3B2524] to-[#1F1415]',
    scrimClass: 'bg-gradient-to-t from-[#211415]/92 via-[#3B2223]/48 to-transparent',
    buttonBg: 'bg-[#94262E] hover:bg-[#762027] text-white',
    buttonBorder: 'border-[#C4A2A7]/60',
  },
  {
    id: 'inter-university',
    category: 'พ.จ.น.ก',
    title: 'ระหว่างมหาลัย',
    subtitle: 'พ.จ.น.ก. สัมพันธ์',
    image: CATEGORY_COVER_IMAGES['พ.จ.น.ก'],
    imagePosition: 'object-center',
    fallbackGradient: 'from-[#5B494E] via-[#3B2D31] to-[#1E1719]',
    scrimClass: 'bg-gradient-to-t from-[#221A1D]/92 via-[#3C2F34]/48 to-transparent',
    buttonBg: 'bg-[#EFE6E6]/95 hover:bg-[#E4D8DA] text-[#8F3D4B]',
    buttonBorder: 'border-[#EFE6E6]',
  },
];

const NAV_LINKS: { id: AppTab; label: string }[] = [
  { id: 'live', label: 'ผลสด' },
  { id: 'schedule', label: 'ตารางแข่ง' },
  { id: 'standings', label: 'คะแนนรวม' },
  { id: 'awards', label: 'ผลรางวัล' },
  { id: 'manage', label: 'จัดการระบบ' },
];

export function HomePortalView({
  liveCount,
  liveCategories,
  onEnterCategory,
  onViewAllLive,
  onNavigateTab,
}: HomePortalViewProps) {
  const { user, profile, role, canScore, isAdmin, isSuperAdmin, signingIn, loginWithGoogle, logout } = useAuth();

  const visibleNavLinks = NAV_LINKS
    .filter((item) => item.id !== 'manage' || canScore)
    .map((item) =>
      item.id === 'manage' && !isAdmin ? { ...item, label: 'จดคะแนน' } : item,
    );

  const handleNav = (tab: AppTab) => {
    onNavigateTab(tab);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#E8DFDF] text-[#221718]">
      {/* 1. Calm White Header */}
      <header className="sticky top-0 z-40 pt-safe bg-[#EFE6E6]/95 backdrop-blur-md border-b border-[#D3C4C6]">
        <div className="max-w-6xl mx-auto h-[64px] px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="flex items-center gap-2.5 text-left min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#94262E] rounded-xl"
          >
            <img
              src={APP_LOGO_IMAGE}
              alt={`${APP_BRAND_NAME} logo`}
              className="w-10 h-11 sm:w-11 sm:h-12 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(35,26,27,0.16)]"
            />
            <span className="leading-tight whitespace-nowrap">
              <span className="block text-[10px] sm:text-[11px] font-medium text-[#7A6166]">
                ระบบรายงานผลและจัดการแข่งขันกีฬา
              </span>
              <span className="block text-base sm:text-lg font-extrabold tracking-wide text-[#701A21]">
                {APP_BRAND_NAME}
              </span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="เมนูหลัก">
            {visibleNavLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className="text-sm font-medium text-[#4A3A3D] hover:text-[#94262E] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
                {item.id === 'live' && liveCount > 0 && (
                  <span className="ml-1 font-mono tabular-nums text-xs text-[#94262E] font-bold">
                    ({liveCount})
                  </span>
                )}
              </button>
            ))}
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

      {/* 2. Calm Panoramic Hero Banner (soft muted scrim, zero neon glare) */}
      <section
        aria-label={`ศูนย์รวมผลการแข่งขันกีฬา ${APP_BRAND_NAME}`}
        className="relative w-full overflow-hidden bg-[#3F2327]"
      >
        <div className="relative w-full h-[185px] sm:h-[255px] md:h-[305px] lg:h-[340px]">
          <img
            src={heroBannerImg}
            alt={`บรรยากาศการแข่งขันกีฬา ${APP_BRAND_NAME}`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#2D191D]/72 via-[#3F2227]/50 to-[#2D191D]/72" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#241518]/68 via-transparent to-[#241518]/20" />

          <div className="relative z-10 h-full max-w-5xl mx-auto px-4 sm:px-6 pb-5 sm:pb-7 flex flex-col items-center justify-center text-center">
            <span className="inline-flex items-center px-4 py-1 rounded-full bg-[#7A4448]/70 backdrop-blur-xs border border-white/15 text-[11px] sm:text-sm font-medium text-white tracking-wide shadow-xs">
              ศูนย์รวมผลการแข่งขันกีฬา
            </span>
            <h1 className="mt-2.5 text-2xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] [text-wrap:balance]">
              ติดตามผลสด{' '}
              <span className="text-white">ครบทุกระดับ</span>
            </h1>
            <p className="mt-2 text-[11px] sm:text-sm text-white/90 font-normal max-w-xl drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
              ภายในโรงเรียน · ภายในมหาลัย · ระหว่างมหาลัย
            </p>
          </div>
        </div>
      </section>

      {/* Overlapping Floating Live CTA Pill */}
      {liveCount > 0 && (
        <div className="relative z-20 -mt-6 sm:-mt-7 px-4 flex justify-center">
          <button
            type="button"
            onClick={() => (onViewAllLive ? onViewAllLive() : handleNav('live'))}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[52px] px-6 sm:px-8 rounded-full bg-[#F3ECEC] border-2 border-[#B87D84] text-[#7A1C23] text-xs sm:text-sm md:text-base font-bold shadow-[0_8px_24px_rgba(155,29,38,0.18)] hover:bg-[#E8DCDE] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-[#8E222A] shrink-0" />
            <span className="tabular-nums">กำลังแข่งขันสด {liveCount} คู่ · ดูผลสดทั้งหมด</span>
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#7A1C23] shrink-0" />
          </button>
        </div>
      )}

      {/* 3. Three Vertical Portrait Cards Side-by-Side */}
      <main className={`flex-1 w-full max-w-5xl mx-auto px-3 sm:px-6 ${liveCount > 0 ? 'pt-8 sm:pt-11' : 'pt-10 sm:pt-12'} pb-10 sm:pb-14 flex flex-col justify-center`}>
        <div className="text-center mb-5 sm:mb-7">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#221718]">
            เลือกระดับการแข่งขัน
          </h2>
          <p className="text-xs sm:text-sm text-[#544346] mt-1">
            แตะหมวดหมู่ที่ต้องการเพื่อดูผลสด ตารางแข่ง และคะแนนรวม
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-5 md:gap-7">
          {PORTAL_CARDS.map((card) => {
            const hasLive = liveCategories.includes(card.category);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onEnterCategory(card.category)}
                className={`group relative aspect-[3/4] w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-b ${card.fallbackGradient} ring-2 ring-[#E8DFDF] shadow-[0_8px_22px_rgba(35,26,27,0.12)] text-center transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#94262E]/40 cursor-pointer`}
              >
                <img
                  src={card.image}
                  alt={`${card.title} ${card.subtitle}`}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-cover ${card.imagePosition || 'object-center'} transition-transform duration-300 group-hover:scale-105`}
                />
                <div className={`absolute inset-0 ${card.scrimClass}`} />

                {hasLive && (
                  <span className="absolute top-2 right-2 sm:top-3 sm:right-3 z-20 inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-full bg-[#8E222A] text-white text-[10px] sm:text-xs font-bold shadow-[0_2px_8px_rgba(200,35,51,0.45)]">
                    สด
                  </span>
                )}

                <div className="relative z-10 h-full flex flex-col justify-end items-center px-1.5 pb-2.5 sm:px-4 sm:pb-5 md:pb-6">
                  <div className="text-white font-bold leading-[1.25] text-[12px] min-[400px]:text-[13px] sm:text-lg md:text-xl drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
                    {card.title}
                  </div>
                  <div className="mt-0.5 text-[9.5px] min-[400px]:text-[10.5px] sm:text-xs font-normal text-[#F2E2E5] truncate max-w-full drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]">
                    {card.subtitle}
                  </div>

                  <span
                    className={`mt-2 sm:mt-3.5 w-full max-w-[184px] min-h-[30px] sm:min-h-[40px] px-2 sm:px-4 rounded-full ${card.buttonBg} border ${card.buttonBorder} shadow-xs text-[10px] min-[400px]:text-[11px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap`}
                  >
                    <span>เข้าดูรายการ</span>
                    <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 transition-transform group-hover:translate-x-0.5 shrink-0" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* 4. Deep Crimson Footer matching mockup */}
      <footer className="mt-auto bg-[#5E1A21] text-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 pt-8 pb-9 sm:py-10 space-y-5">
          <div className="flex items-center gap-3.5">
            <img
              src={APP_LOGO_IMAGE}
              alt={`${APP_BRAND_NAME} logo`}
              className="w-14 h-16 sm:w-16 sm:h-[72px] object-contain shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]"
            />
            <div>
              <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-xs font-medium text-[#F2DCE0]">
                {APP_BRAND_NAME} · Internal Sports Management
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight">
                ศูนย์รายงานผลและจัดการแข่งขันกีฬา
              </h2>
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.07] border border-white/12 px-4 py-4 sm:px-6 sm:py-5">
            <p className="text-[11px] sm:text-xs font-medium text-[#F0D5DA]">
              รองรับ 3 ระดับการแข่งขัน
            </p>
            <p className="mt-1 text-sm sm:text-base font-semibold text-white">
              ภายในโรงเรียน · ภายในมหาลัย · ระหว่างมหาลัย
            </p>
            <p className="mt-0.5 text-xs sm:text-sm text-white/75">
              เฟื่องฟ้าเกมส์ · มรภ.นครปฐม · พ.จ.น.ก. สัมพันธ์
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-white/75 border-t border-white/12">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className="hover:text-white transition-colors min-h-[32px]"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-white/60">
              อัปเดตผลคะแนนแบบเรียลไทม์
            </span>
          </div>
        </div>
      </footer>

    </div>
  );
}
