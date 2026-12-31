import { useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { TopNav } from './components/TopNav.tsx';
import { HomePortalView } from './components/HomePortalView.tsx';
import { LiveOverviewView } from './components/LiveOverviewView.tsx';
import { ScheduleView } from './components/ScheduleView.tsx';
import { StandingsView } from './components/StandingsView.tsx';
import { AwardsView } from './components/AwardsView.tsx';
import { ManageView } from './components/ManageView.tsx';
import { MatchDetailDrawer } from './components/MatchDetailDrawer.tsx';
import { useSportsData } from './hooks/useSportsData.ts';
import { ALL_CATEGORIES, filterMatchesByCategory } from './lib/categoryScope.ts';
import { readCurrentRoute, writeCurrentRoute } from './lib/urlRouting.ts';
import { APP_BRAND_NAME, APP_LOGO_IMAGE, type AppTab, type Match } from './types.ts';

function SportsAppShell() {
  const { authError, clearAuthError } = useAuth();
  const initialRoute = useMemo(() => readCurrentRoute(), []);
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialRoute.category);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(initialRoute.matchId);

  const shouldLoadFullData = activeTab !== 'home' || selectedMatchId !== null;
  const {
    competitions,
    sports,
    teams,
    matches,
    awards,
    liveMatchesCount,
    liveCategories,
    loading,
    error,
    hasMoreMatches,
    loadingMoreMatches,
    loadMoreMatches,
    refreshStaticData,
  } = useSportsData(shouldLoadFullData);

  // Sync URL query params so refreshes and shared links preserve tab, category, and open match.
  useEffect(() => {
    writeCurrentRoute(
      { tab: activeTab, category: selectedCategory, matchId: selectedMatchId },
      true,
    );
  }, [activeTab, selectedCategory, selectedMatchId]);

  useEffect(() => {
    const handlePopState = () => {
      const next = readCurrentRoute();
      setActiveTab(next.tab);
      setSelectedCategory(next.category);
      setSelectedMatchId(next.matchId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const scopedLiveCount = useMemo(
    () =>
      activeTab === 'home'
        ? liveMatchesCount
        : filterMatchesByCategory(matches, selectedCategory).filter((m) => m.status === 'LIVE').length,
    [activeTab, liveMatchesCount, matches, selectedCategory],
  );

  const handleTabChange = (tab: AppTab) => {
    setActiveTab(tab);
    writeCurrentRoute({ tab, category: selectedCategory, matchId: selectedMatchId });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleEnterCategory = (category: string) => {
    setSelectedCategory(category);
    setActiveTab('live');
    writeCurrentRoute({ tab: 'live', category, matchId: selectedMatchId });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleViewAllLive = () => {
    setSelectedCategory(ALL_CATEGORIES);
    setActiveTab('live');
    writeCurrentRoute({ tab: 'live', category: ALL_CATEGORIES, matchId: selectedMatchId });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectMatch = (match: Match) => {
    setSelectedMatchId(match.id);
    writeCurrentRoute({ tab: activeTab, category: selectedCategory, matchId: match.id });
  };

  const handleCloseMatch = () => {
    setSelectedMatchId(null);
    writeCurrentRoute({ tab: activeTab, category: selectedCategory, matchId: null });
  };

  // Keep open drawer always synchronized with live Firestore updates!
  const selectedMatch: Match | null = useMemo(
    () => (selectedMatchId ? matches.find((m) => m.id === selectedMatchId) ?? null : null),
    [matches, selectedMatchId],
  );

  if (activeTab === 'home') {
    return (
      <>
        <HomePortalView
          liveCount={liveMatchesCount}
          liveCategories={liveCategories}
          onEnterCategory={handleEnterCategory}
          onViewAllLive={handleViewAllLive}
          onNavigateTab={handleTabChange}
        />
        <MatchDetailDrawer match={selectedMatch} onClose={handleCloseMatch} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#E8DFDF] text-[#221718] flex flex-col">
      <TopNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        liveCount={scopedLiveCount}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-12 space-y-6">
        {authError && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button type="button" onClick={clearAuthError} className="text-xs font-semibold underline shrink-0">
              ปิด
            </button>
          </div>
        )}

        {error && (
          <div className="bg-[#F2E0E2] border border-[#D4A7AD] text-[#762027] text-sm rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        {activeTab === 'live' && (
          <LiveOverviewView
            competitions={competitions}
            teams={teams}
            matches={matches}
            awards={awards}
            loading={loading}
            selectedCategory={selectedCategory}
            onSelectMatch={handleSelectMatch}
            onNavigateTab={handleTabChange}
            onDataMutated={refreshStaticData}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            competitions={competitions}
            sports={sports}
            matches={matches}
            selectedCategory={selectedCategory}
            onSelectMatch={handleSelectMatch}
            onNavigateTab={handleTabChange}
          />
        )}

        {activeTab === 'standings' && (
          <StandingsView
            competitions={competitions}
            teams={teams}
            matches={matches}
            selectedCategory={selectedCategory}
            onSelectMatch={handleSelectMatch}
            onNavigateTab={handleTabChange}
          />
        )}

        {activeTab === 'awards' && (
          <AwardsView
            competitions={competitions}
            awards={awards}
            selectedCategory={selectedCategory}
            onNavigateTab={handleTabChange}
          />
        )}

        {activeTab === 'manage' && (
          <ManageView
            competitions={competitions}
            sports={sports}
            teams={teams}
            matches={matches}
            awards={awards}
            selectedCategory={selectedCategory}
            onSelectMatch={handleSelectMatch}
            onNavigateTab={handleTabChange}
            onDataMutated={refreshStaticData}
          />
        )}

        {hasMoreMatches && (activeTab === 'schedule' || activeTab === 'standings' || activeTab === 'manage') && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              disabled={loadingMoreMatches}
              onClick={() => void loadMoreMatches()}
              className="min-h-[40px] px-5 rounded-full border border-[#C8B7BA] bg-[#F3ECEC] hover:bg-[#EAE0E1] text-xs font-semibold text-[#5E2B31] disabled:opacity-60 cursor-pointer"
            >
              {loadingMoreMatches ? 'กำลังโหลดข้อมูลย้อนหลัง...' : 'โหลดประวัติการแข่งขันเก่าเพิ่มเติม'}
            </button>
          </div>
        )}
      </main>

      <footer className="hidden md:block mt-auto bg-[#592329] text-white">
        <div className="max-w-6xl mx-auto px-6 py-7 flex items-center justify-between gap-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => handleTabChange('home')}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#F2DCE0] hover:text-white transition-colors"
            >
              <img
                src={APP_LOGO_IMAGE}
                alt={`${APP_BRAND_NAME} logo`}
                className="w-8 h-9 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
              />
              <span>{APP_BRAND_NAME} · กลับหน้าแรก</span>
            </button>
            <p className="text-xs text-white/75">
              ภายในโรงเรียน (เฟื่องฟ้าเกมส์) · ภายในมหาลัย (มรภ.นครปฐม) · ระหว่างมหาลัย (พ.จ.น.ก. สัมพันธ์)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-white/75 shrink-0">
            <button type="button" onClick={() => handleTabChange('live')} className="hover:text-white">ผลสด</button>
            <button type="button" onClick={() => handleTabChange('schedule')} className="hover:text-white">ตารางแข่ง</button>
            <button type="button" onClick={() => handleTabChange('standings')} className="hover:text-white">คะแนนรวม</button>
            <button type="button" onClick={() => handleTabChange('awards')} className="hover:text-white">ผลรางวัล</button>
          </div>
        </div>
      </footer>

      <MatchDetailDrawer match={selectedMatch} onClose={handleCloseMatch} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SportsAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
