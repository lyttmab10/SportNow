import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../backend/firebase.ts';
import {
  listAwards,
  listCompetitions,
  listMatchesPage,
  listSports,
} from '../../backend/sportsService.ts';
import type {
  Award,
  Competition,
  Match,
  ScoreLog,
  Sport,
  Team,
} from '../types.ts';

const LIVE_MATCHES_WINDOW = 200;

interface SportsDataState {
  competitions: Competition[];
  sports: Sport[];
  teams: Team[];
  matches: Match[];
  awards: Award[];
  liveMatchesCount: number;
  liveCategories: string[];
  loading: boolean;
  error: string | null;
  hasMoreMatches: boolean;
  loadingMoreMatches: boolean;
  loadMoreMatches: () => Promise<void>;
  refreshStaticData: () => Promise<void>;
}

/**
 * Quota-conscious sports data loader:
 * - On the Home portal (`enabled === false`), attaches ONLY a lightweight LIVE-matches listener
 *   so spectators on the landing page never open 5 full-collection realtime streams.
 * - When entering any view (`enabled === true`):
 *   - `competitions`, `sports`, and `awards` load once via `getDocs` (refreshed via `refreshStaticData()`).
 *   - `teams` and recent `matches` stay synced via bounded `onSnapshot` listeners.
 *   - Older historical matches load on demand via deterministic cursor pagination (`loadMoreMatches`).
 */
export function useSportsData(enabled = true): SportsDataState {
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [liveWindowMatches, setLiveWindowMatches] = useState<Match[]>([]);
  const [olderMatches, setOlderMatches] = useState<Match[]>([]);
  const [awards, setAwards] = useState<Award[]>([]);

  const [homeLiveCount, setHomeLiveCount] = useState(0);
  const [homeLiveCategories, setHomeLiveCategories] = useState<string[]>([]);

  const [readyFlags, setReadyFlags] = useState({
    competitions: false,
    sports: false,
    teams: false,
    matches: false,
    awards: false,
  });
  const [error, setError] = useState<string | null>(null);

  const staticLoadedRef = useRef(false);
  const olderCursorRef = useRef<QueryDocumentSnapshot | null>(null);
  const [hasMoreMatches, setHasMoreMatches] = useState(false);
  const [loadingMoreMatches, setLoadingMoreMatches] = useState(false);

  const refreshStaticData = useCallback(async () => {
    try {
      const [nextComps, nextSports, nextAwards] = await Promise.all([
        listCompetitions(),
        listSports(),
        listAwards(),
      ]);
      setCompetitions(nextComps);
      setSports(nextSports);
      setAwards(nextAwards);
      staticLoadedRef.current = true;
    } catch {
      setError('ไม่สามารถโหลดข้อมูลอ้างอิง (รายการแข่ง/กีฬา/รางวัล) ได้');
    } finally {
      setReadyFlags((f) => ({ ...f, competitions: true, sports: true, awards: true }));
    }
  }, []);

  // Lightweight listener ONLY while on the Home portal
  useEffect(() => {
    if (enabled) return;
    const q = query(
      collection(db, 'matches'),
      where('status', '==', 'LIVE'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setHomeLiveCount(snap.size);
        const cats = Array.from(
          new Set(
            snap.docs
              .map((d) => (d.data() as Partial<Match>).categoryType)
              .filter((c): c is string => typeof c === 'string' && c.length > 0),
          ),
        );
        setHomeLiveCategories(cats);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'matches');
        } catch {
          // keep landing page usable even if offline
        }
      },
    );
    return unsub;
  }, [enabled]);

  // One-time static fetch when entering any interior view
  useEffect(() => {
    if (!enabled || staticLoadedRef.current) return;
    void refreshStaticData();
  }, [enabled, refreshStaticData]);

  // Realtime listeners for live scoreboard (`matches`) & standings (`teams`) only when needed
  useEffect(() => {
    if (!enabled) return;

    const unsubTeams = onSnapshot(
      query(collection(db, 'teams'), orderBy('totalPoints', 'desc'), limit(150)),
      (snap) => {
        setTeams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })));
        setReadyFlags((f) => ({ ...f, teams: true }));
      },
      (err) => {
        setError('ไม่สามารถโหลดข้อมูลทีมได้');
        setReadyFlags((f) => ({ ...f, teams: true }));
        try {
          handleFirestoreError(err, OperationType.LIST, 'teams');
        } catch {
          // surfaced via UI banner
        }
      },
    );

    const unsubMatches = onSnapshot(
      query(
        collection(db, 'matches'),
        orderBy('matchDate', 'desc'),
        orderBy(documentId(), 'desc'),
        limit(LIVE_MATCHES_WINDOW),
      ),
      (snap) => {
        setLiveWindowMatches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Match, 'id'>) })));
        setReadyFlags((f) => ({ ...f, matches: true }));
        if (!olderCursorRef.current) {
          olderCursorRef.current =
            snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
          setHasMoreMatches(snap.docs.length >= LIVE_MATCHES_WINDOW);
        }
      },
      (err) => {
        setError('ไม่สามารถโหลดข้อมูลการแข่งขันแบบเรียลไทม์ได้');
        setReadyFlags((f) => ({ ...f, matches: true }));
        try {
          handleFirestoreError(err, OperationType.LIST, 'matches');
        } catch {
          // surfaced via UI banner
        }
      },
    );

    return () => {
      unsubTeams();
      unsubMatches();
    };
  }, [enabled]);

  const loadMoreMatches = useCallback(async () => {
    if (loadingMoreMatches || !hasMoreMatches || !olderCursorRef.current) return;
    setLoadingMoreMatches(true);
    try {
      const page = await listMatchesPage({
        pageSize: 100,
        cursor: olderCursorRef.current,
      });
      olderCursorRef.current = page.cursor;
      setHasMoreMatches(page.hasMore);
      if (page.items.length > 0) {
        setOlderMatches((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...page.items.filter((m) => !seen.has(m.id))];
        });
      }
    } catch {
      setError('ไม่สามารถโหลดประวัติการแข่งขันเพิ่มเติมได้');
    } finally {
      setLoadingMoreMatches(false);
    }
  }, [hasMoreMatches, loadingMoreMatches]);

  // Merge live window + older archived pages without duplicates
  const matches = useMemo(() => {
    if (olderMatches.length === 0) return liveWindowMatches;
    const liveIds = new Set(liveWindowMatches.map((m) => m.id));
    return [...liveWindowMatches, ...olderMatches.filter((m) => !liveIds.has(m.id))];
  }, [liveWindowMatches, olderMatches]);

  const liveMatchesCount = useMemo(
    () =>
      enabled && readyFlags.matches
        ? matches.filter((m) => m.status === 'LIVE').length
        : homeLiveCount,
    [enabled, readyFlags.matches, matches, homeLiveCount],
  );

  const liveCategories = useMemo(
    () =>
      enabled && readyFlags.matches
        ? Array.from(new Set(matches.filter((m) => m.status === 'LIVE').map((m) => m.categoryType)))
        : homeLiveCategories,
    [enabled, readyFlags.matches, matches, homeLiveCategories],
  );

  const loading =
    enabled &&
    (!readyFlags.competitions ||
      !readyFlags.sports ||
      !readyFlags.teams ||
      !readyFlags.matches ||
      !readyFlags.awards);

  return {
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
  };
}

export function useMatchScoreLogs(matchId: string | null) {
  const [logs, setLogs] = useState<ScoreLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!matchId) {
      setLogs([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const q = query(
      collection(db, 'scores'),
      where('matchId', '==', matchId),
      limit(200),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ScoreLog, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setLogs(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'scores');
        } catch {
          // ignore after structured log
        }
      },
    );
    return unsub;
  }, [matchId]);

  return { logs, loading };
}
