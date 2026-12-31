import {
  collection,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import type {
  Competition,
  Match,
  MatchParticipant,
  MatchResult,
  MatchStatus,
  SetScore,
  Sport,
  Team,
} from '../../frontend/types.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import {
  countSetsWonFromHistory,
  evaluateSetStatus,
  getActiveSetScores,
  getSportRule,
} from '../../frontend/lib/sportRules.ts';
import {
  cleanText,
  FIELD_LIMITS,
  makeSafeId,
  validateDate,
  validateHexColor,
  validateTime,
} from '../../frontend/lib/validation.ts';

// =========================================================
// Matches + Schedules + MatchTeams (Atomic Batch)
// =========================================================
export async function createMatchWithSchedule(
  uid: string,
  input: {
    competition: Competition;
    sport: Sport;
    roundName: string;
    matchDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    selectedTeams: Team[];
    refereeId?: string;
    refereeName?: string;
  },
): Promise<string> {
  if (input.selectedTeams.length < 1 || input.selectedTeams.length > 8) {
    throw new Error('กรุณาเลือกทีมเข้าร่วม 1–8 ทีม');
  }
  const matchId = makeSafeId('match');
  const batch = writeBatch(db);
  const participants: MatchParticipant[] = input.selectedTeams.map((t) => ({
    teamId: t.id,
    teamName: cleanText(t.name, FIELD_LIMITS.teamName),
    colorCode: validateHexColor(t.colorCode),
    score: 0,
    result: 'PENDING',
    pointsEarned: 0,
  }));

  const cleanDate = validateDate(input.matchDate);
  const cleanStart = validateTime(input.startTime);
  const cleanEnd = validateTime(input.endTime, true);
  const cleanVenue = cleanText(input.venue, FIELD_LIMITS.venue);

  const isTwoTeamSets = input.sport.scoreType === 'SETS' && participants.length === 2;
  const initialSetScores: SetScore[] | undefined = isTwoTeamSets
    ? [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }]
    : undefined;

  const matchPayload: Record<string, unknown> = {
    competitionId: input.competition.id,
    competitionName: cleanText(input.competition.name, FIELD_LIMITS.competitionName),
    categoryType: cleanText(input.competition.categoryType, FIELD_LIMITS.categoryType),
    sportId: input.sport.id,
    sportName: cleanText(input.sport.name, FIELD_LIMITS.sportName),
    sportUnit: cleanText(input.sport.unit, FIELD_LIMITS.unit),
    scoreType: input.sport.scoreType,
    roundName: cleanText(input.roundName, FIELD_LIMITS.roundName),
    status: 'UPCOMING',
    refereeId: input.refereeId ? cleanText(input.refereeId, FIELD_LIMITS.id) : '',
    refereeName: input.refereeName ? cleanText(input.refereeName, FIELD_LIMITS.fullName) : '',
    matchDate: cleanDate,
    startTime: cleanStart,
    endTime: cleanEnd,
    venue: cleanVenue,
    participants,
    currentPeriod: 1,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (initialSetScores) {
    matchPayload.setScores = initialSetScores;
  }

  batch.set(doc(db, 'matches', matchId), matchPayload);

  batch.set(doc(db, 'schedules', matchId), {
    matchId,
    matchDate: cleanDate,
    startTime: cleanStart,
    endTime: cleanEnd,
    venue: cleanVenue,
    updatedAt: serverTimestamp(),
  });

  for (const team of input.selectedTeams) {
    const mtId = `${matchId}_${team.id}`.slice(0, FIELD_LIMITS.id);
    batch.set(doc(db, 'matchTeams', mtId), {
      matchId,
      teamId: team.id,
      finalScore: 0,
      result: 'PENDING',
      pointsEarned: 0,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return matchId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

export async function updateMatchSchedule(
  matchId: string,
  input: {
    matchDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    roundName: string;
    refereeId?: string;
    refereeName?: string;
  },
): Promise<void> {
  const cleanDate = validateDate(input.matchDate);
  const cleanStart = validateTime(input.startTime);
  const cleanEnd = validateTime(input.endTime, true);
  const cleanVenue = cleanText(input.venue, FIELD_LIMITS.venue);
  const matchPatch: Record<string, unknown> = {
    matchDate: cleanDate,
    startTime: cleanStart,
    endTime: cleanEnd,
    venue: cleanVenue,
    roundName: cleanText(input.roundName, FIELD_LIMITS.roundName),
    updatedAt: serverTimestamp(),
  };
  if (input.refereeId !== undefined) {
    matchPatch.refereeId = cleanText(input.refereeId, FIELD_LIMITS.id);
  }
  if (input.refereeName !== undefined) {
    matchPatch.refereeName = cleanText(input.refereeName, FIELD_LIMITS.fullName);
  }
  const batch = writeBatch(db);
  batch.update(doc(db, 'matches', matchId), matchPatch);
  batch.update(doc(db, 'schedules', matchId), {
    matchDate: cleanDate,
    startTime: cleanStart,
    endTime: cleanEnd,
    venue: cleanVenue,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function setMatchStatus(matchId: string, status: MatchStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function setMatchPeriod(matchId: string, periodNumber: number): Promise<void> {
  const safePeriod = Math.max(1, Math.min(10, Math.round(periodNumber)));
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      currentPeriod: safePeriod,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `matches/${matchId}`);
  }
}

// Atomic Real-Time Score Recording + Audit Log + MatchTeam Sync
export async function recordScoreDelta(
  user: { uid: string; fullName: string },
  matchId: string,
  teamId: string,
  delta: number,
  note: string,
): Promise<void> {
  const safeDelta = Math.max(-1000, Math.min(1000, Math.round(delta)));
  if (safeDelta === 0) return;

  const matchRef = doc(db, 'matches', matchId);
  const scoreLogId = makeSafeId('sc');
  const scoreLogRef = doc(db, 'scores', scoreLogId);

  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) {
        throw new Error('ไม่พบรายการแข่งขันนี้');
      }
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status === 'FINISHED' || matchData.status === 'CANCELLED') {
        throw new Error('แมตช์นี้สิ้นสุดแล้ว ไม่สามารถบันทึกคะแนนเพิ่มได้');
      }

      let updatedTeamName = '';
      let updatedScore = 0;
      const nextParticipants = matchData.participants.map((p) => {
        if (p.teamId !== teamId) return p;
        updatedTeamName = p.teamName;
        updatedScore = Math.max(0, Math.min(100000, p.score + safeDelta));
        return { ...p, score: updatedScore };
      });

      if (!updatedTeamName) {
        throw new Error('ไม่พบทีมนี้ในแมตช์');
      }

      const nextStatus: MatchStatus = matchData.status === 'UPCOMING' ? 'LIVE' : matchData.status;

      tx.update(matchRef, {
        status: nextStatus,
        participants: nextParticipants,
        updatedAt: serverTimestamp(),
      });

      const mtId = `${matchId}_${teamId}`.slice(0, FIELD_LIMITS.id);
      const mtRef = doc(db, 'matchTeams', mtId);
      tx.update(mtRef, {
        finalScore: updatedScore,
        updatedAt: serverTimestamp(),
      });

      tx.set(scoreLogRef, {
        matchId,
        teamId,
        teamName: cleanText(updatedTeamName, FIELD_LIMITS.teamName),
        updatedBy: user.uid,
        updatedByName: cleanText(user.fullName || 'กรรมการ', FIELD_LIMITS.fullName),
        scoreChange: safeDelta,
        currentScore: updatedScore,
        note: cleanText(note || (safeDelta > 0 ? `เพิ่มคะแนน +${safeDelta}` : `แก้ไขคะแนน ${safeDelta}`), FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

// Atomic Set-Based Point Recording (for Volleyball FIVB, Badminton BWF, Sepak Takraw ISTAF, etc.)
export async function recordSetPointDelta(
  user: { uid: string; fullName: string },
  matchId: string,
  side: 'HOME' | 'AWAY',
  delta: number,
  note: string,
): Promise<void> {
  const safeDelta = Math.max(-20, Math.min(20, Math.round(delta)));
  if (safeDelta === 0) return;

  const matchRef = doc(db, 'matches', matchId);
  const scoreLogId = makeSafeId('sc');
  const scoreLogRef = doc(db, 'scores', scoreLogId);

  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) throw new Error('ไม่พบรายการแข่งขันนี้');
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status === 'FINISHED' || matchData.status === 'CANCELLED') {
        throw new Error('แมตช์นี้สิ้นสุดแล้ว ไม่สามารถบันทึกคะแนนเพิ่มได้');
      }
      if (matchData.participants.length !== 2) {
        throw new Error('การนับเซ็ตรองรับเฉพาะแมตช์แบบ 2 ทีม');
      }

      const fullMatch: Match = { id: matchId, ...matchData };
      const rule = getSportRule(matchData.sportName, matchData.scoreType);
      const home = matchData.participants[0];
      const away = matchData.participants[1];
      const team = side === 'HOME' ? home : away;

      const list: SetScore[] = getActiveSetScores(fullMatch).map((s) => ({ ...s }));
      let activeIdx = list.findIndex((s) => !s.winnerTeamId);
      if (activeIdx === -1) {
        const won = countSetsWonFromHistory(list, home.teamId, away.teamId);
        if (won.homeSets >= rule.setsToWin || won.awaySets >= rule.setsToWin) {
          throw new Error('แข่งขันครบจำนวนเซ็ตตัดสินแล้ว กรุณากดจบการแข่งขันและสรุปผล');
        }
        if (list.length >= 10) {
          throw new Error('บันทึกเซ็ตครบจำนวนสูงสุดแล้ว');
        }
        const nextNum = list.length + 1;
        list.push({ setNumber: nextNum, homeScore: 0, awayScore: 0, winnerTeamId: '' });
        activeIdx = list.length - 1;
      }

      const activeSet = list[activeIdx];
      const nextHome = side === 'HOME' ? Math.max(0, Math.min(99, activeSet.homeScore + safeDelta)) : activeSet.homeScore;
      const nextAway = side === 'AWAY' ? Math.max(0, Math.min(99, activeSet.awayScore + safeDelta)) : activeSet.awayScore;

      list[activeIdx] = {
        setNumber: activeSet.setNumber,
        homeScore: nextHome,
        awayScore: nextAway,
        winnerTeamId: '',
      };

      const nextStatus: MatchStatus = matchData.status === 'UPCOMING' ? 'LIVE' : matchData.status;
      const updatedPoint = side === 'HOME' ? nextHome : nextAway;
      const baseNote = note.trim() || (safeDelta > 0 ? 'ได้แต้ม' : 'ปรับลดแต้ม');
      const logNote = `เซ็ต ${activeSet.setNumber} · ${baseNote} (${nextHome}–${nextAway})`;

      tx.update(matchRef, {
        status: nextStatus,
        setScores: list,
        currentPeriod: Math.max(1, Math.min(10, activeSet.setNumber)),
        updatedAt: serverTimestamp(),
      });

      tx.set(scoreLogRef, {
        matchId,
        teamId: team.teamId,
        teamName: cleanText(team.teamName, FIELD_LIMITS.teamName),
        updatedBy: user.uid,
        updatedByName: cleanText(user.fullName || 'กรรมการ', FIELD_LIMITS.fullName),
        scoreChange: safeDelta,
        currentScore: updatedPoint,
        note: cleanText(logNote, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

// Complete active set, increment sets won, log result, and open next set if needed
export async function completeCurrentSet(
  user: { uid: string; fullName: string },
  matchId: string,
  forcedWinnerSide?: 'HOME' | 'AWAY',
): Promise<void> {
  const matchRef = doc(db, 'matches', matchId);
  const scoreLogId = makeSafeId('sc');
  const scoreLogRef = doc(db, 'scores', scoreLogId);

  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) throw new Error('ไม่พบรายการแข่งขันนี้');
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status === 'FINISHED' || matchData.status === 'CANCELLED') {
        throw new Error('แมตช์นี้สิ้นสุดแล้ว');
      }
      if (matchData.participants.length !== 2) {
        throw new Error('การปิดเซ็ตรองรับเฉพาะแมตช์แบบ 2 ทีม');
      }

      const fullMatch: Match = { id: matchId, ...matchData };
      const rule = getSportRule(matchData.sportName, matchData.scoreType);
      const home = matchData.participants[0];
      const away = matchData.participants[1];

      const list: SetScore[] = getActiveSetScores(fullMatch).map((s) => ({ ...s }));
      const activeIdx = list.findIndex((s) => !s.winnerTeamId);
      if (activeIdx === -1) {
        throw new Error('ไม่มีเซ็ตที่กำลังแข่งขันอยู่');
      }

      const activeSet = list[activeIdx];
      const evalStatus = evaluateSetStatus(rule, activeSet.setNumber, activeSet.homeScore, activeSet.awayScore);
      const winnerSide =
        forcedWinnerSide ||
        evalStatus.winnerSide ||
        (activeSet.homeScore > activeSet.awayScore
          ? 'HOME'
          : activeSet.awayScore > activeSet.homeScore
            ? 'AWAY'
            : null);

      if (!winnerSide) {
        throw new Error('คะแนนในเซ็ตยังเสมอกันอยู่ กรุณาแข่งต่อหรือเลือกทีมที่ชนะเซ็ต');
      }

      const winnerTeam = winnerSide === 'HOME' ? home : away;
      list[activeIdx] = {
        setNumber: activeSet.setNumber,
        homeScore: activeSet.homeScore,
        awayScore: activeSet.awayScore,
        winnerTeamId: winnerTeam.teamId,
      };

      const won = countSetsWonFromHistory(list, home.teamId, away.teamId);
      const nextParticipants: MatchParticipant[] = [
        { ...home, score: won.homeSets },
        { ...away, score: won.awaySets },
      ];

      let nextPeriod = activeSet.setNumber;
      const matchDecided = won.homeSets >= rule.setsToWin || won.awaySets >= rule.setsToWin;
      if (!matchDecided && list.length < rule.maxSets && list.length < 10) {
        const nextSetNumber = list.length + 1;
        list.push({ setNumber: nextSetNumber, homeScore: 0, awayScore: 0, winnerTeamId: '' });
        nextPeriod = nextSetNumber;
      }

      const winnerSetsCount = winnerSide === 'HOME' ? won.homeSets : won.awaySets;
      const winnerScore = winnerSide === 'HOME' ? activeSet.homeScore : activeSet.awayScore;
      const loserScore = winnerSide === 'HOME' ? activeSet.awayScore : activeSet.homeScore;
      const logNote = `จบเซ็ต ${activeSet.setNumber}: ${winnerTeam.teamName} ชนะ ${winnerScore}–${loserScore}`;

      tx.update(matchRef, {
        status: matchData.status === 'UPCOMING' ? 'LIVE' : matchData.status,
        participants: nextParticipants,
        setScores: list,
        currentPeriod: Math.max(1, Math.min(10, nextPeriod)),
        updatedAt: serverTimestamp(),
      });

      tx.update(doc(db, 'matchTeams', `${matchId}_${home.teamId}`.slice(0, FIELD_LIMITS.id)), {
        finalScore: won.homeSets,
        updatedAt: serverTimestamp(),
      });
      tx.update(doc(db, 'matchTeams', `${matchId}_${away.teamId}`.slice(0, FIELD_LIMITS.id)), {
        finalScore: won.awaySets,
        updatedAt: serverTimestamp(),
      });

      tx.set(scoreLogRef, {
        matchId,
        teamId: winnerTeam.teamId,
        teamName: cleanText(winnerTeam.teamName, FIELD_LIMITS.teamName),
        updatedBy: user.uid,
        updatedByName: cleanText(user.fullName || 'กรรมการ', FIELD_LIMITS.fullName),
        scoreChange: 1,
        currentScore: winnerSetsCount,
        note: cleanText(logNote, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

// Edit a specific recorded set score (e.g., fix a typo in Set 1 or Set 2)
export async function updateSetScoreRecord(
  user: { uid: string; fullName: string },
  matchId: string,
  setNumber: number,
  homeScore: number,
  awayScore: number,
): Promise<void> {
  const safeHome = Math.max(0, Math.min(99, Math.round(homeScore)));
  const safeAway = Math.max(0, Math.min(99, Math.round(awayScore)));
  const matchRef = doc(db, 'matches', matchId);
  const scoreLogRef = doc(db, 'scores', makeSafeId('sc'));

  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) throw new Error('ไม่พบรายการแข่งขันนี้');
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status === 'FINISHED' || matchData.status === 'CANCELLED') {
        throw new Error('แมตช์นี้สิ้นสุดแล้ว ไม่สามารถแก้ไขสกอร์เซ็ตได้');
      }
      if (matchData.participants.length !== 2) {
        throw new Error('รองรับเฉพาะแมตช์แบบ 2 ทีม');
      }

      const home = matchData.participants[0];
      const away = matchData.participants[1];
      const fullMatch: Match = { id: matchId, ...matchData };
      const list: SetScore[] = getActiveSetScores(fullMatch).map((s) => ({ ...s }));
      const idx = list.findIndex((s) => s.setNumber === setNumber);
      if (idx === -1) throw new Error('ไม่พบข้อมูลเซ็ตนี้');

      const wasCompleted = Boolean(list[idx].winnerTeamId);
      let winnerTeamId = '';
      if (wasCompleted) {
        if (safeHome > safeAway) winnerTeamId = home.teamId;
        else if (safeAway > safeHome) winnerTeamId = away.teamId;
        else throw new Error('สกอร์เซ็ตที่จบแล้วต้องไม่เสมอกัน');
      }

      list[idx] = {
        setNumber,
        homeScore: safeHome,
        awayScore: safeAway,
        winnerTeamId,
      };

      const won = countSetsWonFromHistory(list, home.teamId, away.teamId);
      const nextParticipants: MatchParticipant[] = [
        { ...home, score: won.homeSets },
        { ...away, score: won.awaySets },
      ];

      tx.update(matchRef, {
        participants: nextParticipants,
        setScores: list,
        updatedAt: serverTimestamp(),
      });
      tx.update(doc(db, 'matchTeams', `${matchId}_${home.teamId}`.slice(0, FIELD_LIMITS.id)), {
        finalScore: won.homeSets,
        updatedAt: serverTimestamp(),
      });
      tx.update(doc(db, 'matchTeams', `${matchId}_${away.teamId}`.slice(0, FIELD_LIMITS.id)), {
        finalScore: won.awaySets,
        updatedAt: serverTimestamp(),
      });

      const refTeam = safeHome >= safeAway ? home : away;
      tx.set(scoreLogRef, {
        matchId,
        teamId: refTeam.teamId,
        teamName: cleanText(refTeam.teamName, FIELD_LIMITS.teamName),
        updatedBy: user.uid,
        updatedByName: cleanText(user.fullName || 'กรรมการ', FIELD_LIMITS.fullName),
        scoreChange: 0,
        currentScore: safeHome >= safeAway ? safeHome : safeAway,
        note: cleanText(`แก้ไขสกอร์เซ็ต ${setNumber} เป็น ${safeHome}–${safeAway}`, FIELD_LIMITS.note),
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

// Atomic Finish Match: Calculate Win/Lose/Draw + Cumulative Team Points
export async function finalizeMatchResults(matchId: string): Promise<void> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) throw new Error('ไม่พบรายการแข่งขันนี้');
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status === 'FINISHED' || matchData.status === 'CANCELLED') {
        throw new Error('แมตช์นี้ถูกปิดผลการแข่งขันแล้ว');
      }

      // Read all team docs first (Firestore transactions require reads before writes)
      const teamRefs = matchData.participants.map((p) => doc(db, 'teams', p.teamId));
      const teamSnaps = await Promise.all(teamRefs.map((ref) => tx.get(ref)));

      const scores = matchData.participants.map((p) => p.score);
      const isTimeSport = matchData.scoreType === 'TIME';
      let bestScore: number;
      if (isTimeSport) {
        const positiveScores = scores.filter((s) => s > 0);
        if (positiveScores.length === 0) {
          throw new Error('กรุณากรอกเวลา (> 0) อย่างน้อย 1 ทีมก่อนปิดผลการแข่งขัน');
        }
        bestScore = Math.min(...positiveScores);
      } else {
        bestScore = Math.max(...scores);
      }
      const winnersCount = isTimeSport
        ? scores.filter((s) => s > 0 && s === bestScore).length
        : scores.filter((s) => s === bestScore).length;

      const updatedParticipants: MatchParticipant[] = matchData.participants.map((p) => {
        let result: MatchResult = 'LOSE';
        let pointsEarned = 0;
        const isEligibleWinner = isTimeSport ? p.score > 0 && p.score === bestScore : p.score === bestScore;
        if (matchData.participants.length === 1) {
          result = 'WIN';
          pointsEarned = 3;
        } else if (winnersCount > 1 && isEligibleWinner) {
          result = 'DRAW';
          pointsEarned = 1;
        } else if (isEligibleWinner) {
          result = 'WIN';
          pointsEarned = 3;
        }
        return { ...p, result, pointsEarned };
      });

      tx.update(matchRef, {
        status: 'FINISHED',
        participants: updatedParticipants,
        updatedAt: serverTimestamp(),
      });

      updatedParticipants.forEach((p, idx) => {
        const mtId = `${matchId}_${p.teamId}`.slice(0, FIELD_LIMITS.id);
        tx.update(doc(db, 'matchTeams', mtId), {
          finalScore: p.score,
          result: p.result,
          pointsEarned: p.pointsEarned,
          updatedAt: serverTimestamp(),
        });

        const tSnap = teamSnaps[idx];
        if (tSnap.exists()) {
          const td = tSnap.data() as Omit<Team, 'id'>;
          tx.update(teamRefs[idx], {
            wins: td.wins + (p.result === 'WIN' ? 1 : 0),
            draws: td.draws + (p.result === 'DRAW' ? 1 : 0),
            losses: td.losses + (p.result === 'LOSE' ? 1 : 0),
            totalPoints: td.totalPoints + p.pointsEarned,
            updatedAt: serverTimestamp(),
          });
        }
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

export async function reopenMatch(matchId: string): Promise<void> {
  const matchRef = doc(db, 'matches', matchId);
  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) throw new Error('ไม่พบรายการแข่งขันนี้');
      const matchData = matchSnap.data() as Omit<Match, 'id'>;
      if (matchData.status !== 'FINISHED') {
        throw new Error('เปิดกลับได้เฉพาะแมตช์ที่ปิดผลแล้วเท่านั้น');
      }

      const teamRefs = matchData.participants.map((p) => doc(db, 'teams', p.teamId));
      const teamSnaps = await Promise.all(teamRefs.map((ref) => tx.get(ref)));

      const resetParticipants: MatchParticipant[] = matchData.participants.map((p) => ({
        ...p,
        result: 'PENDING',
        pointsEarned: 0,
      }));

      tx.update(matchRef, {
        status: 'LIVE',
        participants: resetParticipants,
        updatedAt: serverTimestamp(),
      });

      matchData.participants.forEach((p, idx) => {
        const mtId = `${matchId}_${p.teamId}`.slice(0, FIELD_LIMITS.id);
        tx.update(doc(db, 'matchTeams', mtId), {
          result: 'PENDING',
          pointsEarned: 0,
          updatedAt: serverTimestamp(),
        });

        const tSnap = teamSnaps[idx];
        if (tSnap.exists()) {
          const td = tSnap.data() as Omit<Team, 'id'>;
          tx.update(teamRefs[idx], {
            wins: Math.max(0, td.wins - (p.result === 'WIN' ? 1 : 0)),
            draws: Math.max(0, td.draws - (p.result === 'DRAW' ? 1 : 0)),
            losses: Math.max(0, td.losses - (p.result === 'LOSE' ? 1 : 0)),
            totalPoints: Math.max(0, td.totalPoints - p.pointsEarned),
            updatedAt: serverTimestamp(),
          });
        }
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `matches/${matchId}`);
  }
}

export async function deleteMatch(match: Match): Promise<void> {
  const matchRef = doc(db, 'matches', match.id);
  try {
    await runTransaction(db, async (tx) => {
      const matchSnap = await tx.get(matchRef);
      if (!matchSnap.exists()) return;
      const freshMatch = matchSnap.data() as Omit<Match, 'id'>;

      const teamRefs = freshMatch.participants.map((p) => doc(db, 'teams', p.teamId));
      const teamSnaps =
        freshMatch.status === 'FINISHED'
          ? await Promise.all(teamRefs.map((ref) => tx.get(ref)))
          : [];

      if (freshMatch.status === 'FINISHED') {
        freshMatch.participants.forEach((p, idx) => {
          const tSnap = teamSnaps[idx];
          if (tSnap && tSnap.exists()) {
            const td = tSnap.data() as Omit<Team, 'id'>;
            tx.update(teamRefs[idx], {
              wins: Math.max(0, td.wins - (p.result === 'WIN' ? 1 : 0)),
              draws: Math.max(0, td.draws - (p.result === 'DRAW' ? 1 : 0)),
              losses: Math.max(0, td.losses - (p.result === 'LOSE' ? 1 : 0)),
              totalPoints: Math.max(0, td.totalPoints - p.pointsEarned),
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      tx.delete(matchRef);
      tx.delete(doc(db, 'schedules', match.id));
      for (const p of freshMatch.participants) {
        const mtId = `${match.id}_${p.teamId}`.slice(0, FIELD_LIMITS.id);
        tx.delete(doc(db, 'matchTeams', mtId));
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `matches/${match.id}`);
  }
}


export interface MatchesPageResult {
  items: Match[];
  cursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
}

/**
 * Deterministic cursor-based pagination for historical multi-year match archives.
 * Orders by matchDate DESC, documentId DESC so ties on the same date never skip/duplicate rows.
 */
export async function listMatchesPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
  status?: MatchStatus;
} = {}): Promise<MatchesPageResult> {
  const pageSize = Math.min(Math.max(options.pageSize ?? 50, 1), 100);
  const constraints: QueryConstraint[] = [];
  if (options.status) {
    constraints.push(where('status', '==', options.status));
  }
  constraints.push(orderBy('matchDate', 'desc'), orderBy(documentId(), 'desc'));
  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, 'matches'), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Match, 'id'>) })),
      cursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'matches');
  }
}

/**
 * Paginates across ALL teams and ALL FINISHED matches (no 200/500 truncation cap)
 * so standings recalculation stays exact across multi-year tournament archives.
 */
export async function recalculateTeamStandings(): Promise<number> {
  const TEAM_PAGE_SIZE = 200;
  const MATCH_PAGE_SIZE = 300;
  const BATCH_LIMIT = 400;

  try {
    const teamDocs: QueryDocumentSnapshot[] = [];
    let teamCursor: QueryDocumentSnapshot | null = null;
    while (true) {
      const constraints: QueryConstraint[] = [orderBy(documentId(), 'asc')];
      if (teamCursor) constraints.push(startAfter(teamCursor));
      constraints.push(limit(TEAM_PAGE_SIZE));
      const snap = await getDocs(query(collection(db, 'teams'), ...constraints));
      if (snap.empty) break;
      teamDocs.push(...snap.docs);
      if (snap.docs.length < TEAM_PAGE_SIZE) break;
      teamCursor = snap.docs[snap.docs.length - 1];
    }

    const tally = new Map<string, { wins: number; draws: number; losses: number; totalPoints: number }>();
    for (const d of teamDocs) {
      tally.set(d.id, { wins: 0, draws: 0, losses: 0, totalPoints: 0 });
    }

    let matchCursor: QueryDocumentSnapshot | null = null;
    while (true) {
      const constraints: QueryConstraint[] = [
        where('status', '==', 'FINISHED'),
        orderBy(documentId(), 'asc'),
      ];
      if (matchCursor) constraints.push(startAfter(matchCursor));
      constraints.push(limit(MATCH_PAGE_SIZE));
      const snap = await getDocs(query(collection(db, 'matches'), ...constraints));
      if (snap.empty) break;
      for (const d of snap.docs) {
        const m = d.data() as Omit<Match, 'id'>;
        for (const p of m.participants || []) {
          const rec = tally.get(p.teamId);
          if (!rec) continue;
          if (p.result === 'WIN') rec.wins += 1;
          else if (p.result === 'DRAW') rec.draws += 1;
          else if (p.result === 'LOSE') rec.losses += 1;
          rec.totalPoints += p.pointsEarned || 0;
        }
      }
      if (snap.docs.length < MATCH_PAGE_SIZE) break;
      matchCursor = snap.docs[snap.docs.length - 1];
    }

    let batch = writeBatch(db);
    let pending = 0;
    let updatedCount = 0;
    for (const d of teamDocs) {
      const td = d.data() as Omit<Team, 'id'>;
      const next = tally.get(d.id)!;
      if (
        td.wins !== next.wins ||
        td.draws !== next.draws ||
        td.losses !== next.losses ||
        td.totalPoints !== next.totalPoints
      ) {
        batch.update(d.ref, {
          wins: next.wins,
          draws: next.draws,
          losses: next.losses,
          totalPoints: next.totalPoints,
          updatedAt: serverTimestamp(),
        });
        pending += 1;
        updatedCount += 1;
        if (pending >= BATCH_LIMIT) {
          await batch.commit();
          batch = writeBatch(db);
          pending = 0;
        }
      }
    }
    if (pending > 0) await batch.commit();
    return updatedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'teams');
  }
}
