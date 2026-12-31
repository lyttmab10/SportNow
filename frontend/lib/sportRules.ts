import type { Match, ScoreType, SetScore } from '../types.ts';

export type SportRuleId =
  | 'VOLLEYBALL'
  | 'BADMINTON'
  | 'SEPAK_TAKRAW'
  | 'BASKETBALL'
  | 'FOOTBALL'
  | 'FUTSAL'
  | 'ATHLETICS_TIME'
  | 'GENERIC_SETS'
  | 'GENERIC_POINTS';

export interface SportRuleConfig {
  id: SportRuleId;
  federation: string;
  labelTh: string;
  summaryTh: string;
  scoreType: ScoreType;
  /** Number of sets/games needed to win a match (for SETS sports) */
  setsToWin: number;
  /** Max sets in a match (e.g., 3 for Bo3, 5 for Bo5) */
  maxSets: number;
  /** Standard points needed to win a normal set */
  pointsPerSet: number;
  /** Points needed in the final deciding set (if different, e.g., 15 for volleyball) */
  decidingSetPoints: number;
  /** Require winning by 2 clear points (deuce rule) */
  winByTwo: boolean;
  /** Hard point cap (null = unlimited deuce, e.g. FIVB volleyball) */
  hardCap: number | null;
  /** Hard cap for deciding set (if any) */
  decidingHardCap: number | null;
  /** Trigger side switch in deciding set at this leading score (null = none) */
  decidingSwitchAt: number | null;
  /** Period labels for POINTS sports (e.g., Q1–Q4/OT, ครึ่งแรก/ครึ่งหลัง/ET) */
  periods: string[];
  /** Point increment quick buttons for POINTS sports */
  pointSteps: number[];
  /** Allows draw result (false for basketball, sets sports, etc.) */
  allowsDraw: boolean;
  /** Quick preset event notes for referees on mobile */
  quickNotes: string[];
}

export const SPORT_RULES: Record<SportRuleId, SportRuleConfig> = {
  VOLLEYBALL: {
    id: 'VOLLEYBALL',
    federation: 'FIVB',
    labelTh: 'กติกาวอลเลย์บอลสากล (FIVB)',
    summaryTh:
      'แข่งชนะ 2 ใน 3 หรือ 3 ใน 5 เซ็ต · เซ็ตปกติ 25 แต้ม (ดิวซ์นำ 2 ไม่จำกัดแต้มสูงสุด) · เซ็ตตัดสิน 15 แต้ม (เปลี่ยนแดนที่ 8 แต้ม)',
    scoreType: 'SETS',
    setsToWin: 2,
    maxSets: 3,
    pointsPerSet: 25,
    decidingSetPoints: 15,
    winByTwo: true,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: 8,
    periods: [],
    pointSteps: [1],
    allowsDraw: false,
    quickNotes: ['ตบทำแต้ม', 'บล็อกได้แต้ม', 'เสิร์ฟเอซ', 'คู่แข่งเสียแต้ม', 'แก้ไขคะแนน'],
  },
  BADMINTON: {
    id: 'BADMINTON',
    federation: 'BWF',
    labelTh: 'กติกาแบดมินตันสากล (BWF)',
    summaryTh:
      'แข่งชนะ 2 ใน 3 เกม · เกมละ 21 แต้ม (ดิวซ์ 20–20 นำ 2 แต้ม สูงสุด 30 แต้ม) · พักครึ่งที่ 11 แต้ม และเปลี่ยนแดนเกม 3 ที่ 11 แต้ม',
    scoreType: 'SETS',
    setsToWin: 2,
    maxSets: 3,
    pointsPerSet: 21,
    decidingSetPoints: 21,
    winByTwo: true,
    hardCap: 30,
    decidingHardCap: 30,
    decidingSwitchAt: 11,
    periods: [],
    pointSteps: [1],
    allowsDraw: false,
    quickNotes: ['ตบทำแต้ม', 'หยอดหน้าเน็ต', 'ออก/ติดเน็ต', 'เสิร์ฟเสีย', 'แก้ไขคะแนน'],
  },
  SEPAK_TAKRAW: {
    id: 'SEPAK_TAKRAW',
    federation: 'ISTAF (2024)',
    labelTh: 'กติกาเซปักตะกร้อสากล (ISTAF 2024)',
    summaryTh:
      'แข่งชนะ 2 ใน 3 เซ็ต · เซ็ตละ 15 แต้ม (Rally Point) · เสมอ 14–14 ดิวซ์ตัดสินที่ 17 แต้ม (สลับเสิร์ฟทุกแต้ม) · เซ็ต 3 เปลี่ยนแดนที่ 8 แต้ม',
    scoreType: 'SETS',
    setsToWin: 2,
    maxSets: 3,
    pointsPerSet: 15,
    decidingSetPoints: 15,
    winByTwo: false,
    hardCap: 17,
    decidingHardCap: 17,
    decidingSwitchAt: 8,
    periods: [],
    pointSteps: [1],
    allowsDraw: false,
    quickNotes: ['เสิร์ฟเอซ', 'ฟาดลงทำแต้ม', 'บล็อกได้แต้ม', 'คู่แข่งเสียแต้ม', 'แก้ไขคะแนน'],
  },
  BASKETBALL: {
    id: 'BASKETBALL',
    federation: 'FIBA',
    labelTh: 'กติกาบาสเกตบอลสากล (FIBA)',
    summaryTh:
      '4 ควอเตอร์ (Q1–Q4) ควอเตอร์ละ 10 นาที · ทำแต้ม +1 (ลูกโทษ) / +2 / +3 แต้ม · เสมอต่อเวลาพิเศษ (OT) 5 นาที',
    scoreType: 'POINTS',
    setsToWin: 0,
    maxSets: 0,
    pointsPerSet: 0,
    decidingSetPoints: 0,
    winByTwo: false,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: null,
    periods: ['Q1', 'Q2', 'Q3', 'Q4', 'OT'],
    pointSteps: [1, 2, 3],
    allowsDraw: false,
    quickNotes: ['ชูต 3 แต้ม', 'เลย์อัพ/2 แต้ม', 'ลูกโทษ +1', 'ฟาวล์', 'แก้ไขคะแนน'],
  },
  FOOTBALL: {
    id: 'FOOTBALL',
    federation: 'IFAB',
    labelTh: 'กติกาฟุตบอลสากล (IFAB)',
    summaryTh:
      '2 ครึ่ง ครึ่งละ 45 นาที · นับประตู (+1) · ชนะ 3 แต้ม / เสมอ 1 แต้ม / แพ้ 0 แต้ม',
    scoreType: 'POINTS',
    setsToWin: 0,
    maxSets: 0,
    pointsPerSet: 0,
    decidingSetPoints: 0,
    winByTwo: false,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: null,
    periods: ['ครึ่งแรก', 'ครึ่งหลัง', 'ET', 'จุดโทษ'],
    pointSteps: [1],
    allowsDraw: true,
    quickNotes: ['ยิงประตู', 'ลูกโหม่ง', 'จุดโทษ', 'ทำเข้าประตูตัวเอง', 'แก้ไขคะแนน'],
  },
  FUTSAL: {
    id: 'FUTSAL',
    federation: 'FIFA',
    labelTh: 'กติกาฟุตซอลสากล (FIFA)',
    summaryTh:
      '2 ครึ่ง ครึ่งละ 20 นาที (หยุดเวลา) · นับประตู (+1) · ชนะ 3 แต้ม / เสมอ 1 แต้ม / แพ้ 0 แต้ม',
    scoreType: 'POINTS',
    setsToWin: 0,
    maxSets: 0,
    pointsPerSet: 0,
    decidingSetPoints: 0,
    winByTwo: false,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: null,
    periods: ['ครึ่งแรก', 'ครึ่งหลัง', 'ET', 'จุดโทษ'],
    pointSteps: [1],
    allowsDraw: true,
    quickNotes: ['ยิงประตู', 'จุดโทษ', 'ลูกโทษที่ 2 (10 ม.)', 'ฟาวล์รวม', 'แก้ไขคะแนน'],
  },
  ATHLETICS_TIME: {
    id: 'ATHLETICS_TIME',
    federation: 'World Athletics',
    labelTh: 'กติกากรีฑาสากล (World Athletics)',
    summaryTh: 'แข่งจับเวลา (วินาที) · ทีมที่เข้าเส้นชัยด้วยเวลาน้อยที่สุดเป็นผู้ชนะ',
    scoreType: 'TIME',
    setsToWin: 0,
    maxSets: 0,
    pointsPerSet: 0,
    decidingSetPoints: 0,
    winByTwo: false,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: null,
    periods: [],
    pointSteps: [1],
    allowsDraw: false,
    quickNotes: ['บันทึกเวลาเข้าเส้นชัย', 'ปรับเวลา', 'ยืนยันผลจับเวลา'],
  },
  GENERIC_SETS: {
    id: 'GENERIC_SETS',
    federation: 'สากล',
    labelTh: 'กติกานับเซ็ตมาตรฐาน',
    summaryTh: 'แข่งชนะ 2 ใน 3 เซ็ต · เซ็ตละ 21 แต้ม (ดิวซ์นำ 2 แต้ม สูงสุด 30 แต้ม)',
    scoreType: 'SETS',
    setsToWin: 2,
    maxSets: 3,
    pointsPerSet: 21,
    decidingSetPoints: 21,
    winByTwo: true,
    hardCap: 30,
    decidingHardCap: 30,
    decidingSwitchAt: 11,
    periods: [],
    pointSteps: [1],
    allowsDraw: false,
    quickNotes: ['ทำแต้ม', 'ชนะเซต', 'ฟาวล์', 'แก้ไขคะแนน'],
  },
  GENERIC_POINTS: {
    id: 'GENERIC_POINTS',
    federation: 'สากล',
    labelTh: 'กติกานับแต้มมาตรฐาน',
    summaryTh: 'บันทึกคะแนนสะสมรวม · ชนะ 3 แต้ม / เสมอ 1 แต้ม / แพ้ 0 แต้ม',
    scoreType: 'POINTS',
    setsToWin: 0,
    maxSets: 0,
    pointsPerSet: 0,
    decidingSetPoints: 0,
    winByTwo: false,
    hardCap: null,
    decidingHardCap: null,
    decidingSwitchAt: null,
    periods: ['ครึ่งแรก', 'ครึ่งหลัง'],
    pointSteps: [1],
    allowsDraw: true,
    quickNotes: ['ทำแต้ม', 'ฟาวล์', 'แก้ไขคะแนน'],
  },
};

export function getSportRule(sportName: string, scoreType: ScoreType): SportRuleConfig {
  const n = sportName.toLowerCase();
  if (n.includes('วอลเลย์') || n.includes('volley')) return SPORT_RULES.VOLLEYBALL;
  if (n.includes('แบด') || n.includes('badminton')) return SPORT_RULES.BADMINTON;
  if (n.includes('ตะกร้อ') || n.includes('takraw')) return SPORT_RULES.SEPAK_TAKRAW;
  if (n.includes('บาส') || n.includes('basket')) return SPORT_RULES.BASKETBALL;
  if (n.includes('ฟุตซอล') || n.includes('futsal')) return SPORT_RULES.FUTSAL;
  if (n.includes('ฟุตบอล') || n.includes('football') || n.includes('soccer')) return SPORT_RULES.FOOTBALL;
  if (scoreType === 'TIME' || n.includes('วิ่ง') || n.includes('ว่าย')) return SPORT_RULES.ATHLETICS_TIME;
  if (scoreType === 'SETS') return SPORT_RULES.GENERIC_SETS;
  return SPORT_RULES.GENERIC_POINTS;
}

export interface SetStatusEvaluation {
  setNumber: number;
  isDecidingSet: boolean;
  targetPoints: number;
  hardCap: number | null;
  isDeuce: boolean;
  /** 'HOME' | 'AWAY' | null */
  winnerSide: 'HOME' | 'AWAY' | null;
  /** True when one side is exactly 1 point away from winning this set */
  setPointSide: 'HOME' | 'AWAY' | null;
  /** True when teams should switch court sides now (deciding set) */
  shouldSwitchSides: boolean;
  switchSideAt: number | null;
  badgeText: string | null;
}

export function evaluateSetStatus(
  rule: SportRuleConfig,
  setNumber: number,
  homeScore: number,
  awayScore: number,
): SetStatusEvaluation {
  const isDecidingSet = setNumber >= rule.maxSets;
  const targetPoints = isDecidingSet ? rule.decidingSetPoints : rule.pointsPerSet;
  const hardCap = isDecidingSet ? rule.decidingHardCap : rule.hardCap;
  const switchSideAt = isDecidingSet ? rule.decidingSwitchAt : null;

  const maxPts = Math.max(homeScore, awayScore);
  const minPts = Math.min(homeScore, awayScore);
  const diff = Math.abs(homeScore - awayScore);

  let isDeuce = false;
  let winnerSide: 'HOME' | 'AWAY' | null = null;

  if (rule.id === 'SEPAK_TAKRAW') {
    // ISTAF 2024: First to 15; if tied 14-14 -> extended to 17 (first to 17 wins)
    if (homeScore >= 14 && awayScore >= 14 && maxPts < 17) {
      isDeuce = true;
    }
    if (homeScore >= 14 && awayScore >= 14) {
      if (homeScore >= 17) winnerSide = 'HOME';
      else if (awayScore >= 17) winnerSide = 'AWAY';
    } else if (homeScore >= targetPoints) {
      winnerSide = 'HOME';
    } else if (awayScore >= targetPoints) {
      winnerSide = 'AWAY';
    }
  } else {
    // FIVB / BWF / Generic win-by-two with optional hardCap
    if (minPts >= targetPoints - 1 && (hardCap === null || maxPts < hardCap)) {
      isDeuce = true;
    }
    if (hardCap !== null && maxPts >= hardCap && homeScore !== awayScore) {
      winnerSide = homeScore > awayScore ? 'HOME' : 'AWAY';
    } else if (maxPts >= targetPoints && diff >= 2) {
      winnerSide = homeScore > awayScore ? 'HOME' : 'AWAY';
    }
  }

  // Determine Set Point if no winner yet
  let setPointSide: 'HOME' | 'AWAY' | null = null;
  if (!winnerSide && homeScore !== awayScore) {
    if (rule.id === 'SEPAK_TAKRAW') {
      const effectiveTarget = homeScore >= 14 && awayScore >= 14 ? 17 : targetPoints;
      if (homeScore === effectiveTarget - 1 && homeScore > awayScore) setPointSide = 'HOME';
      else if (awayScore === effectiveTarget - 1 && awayScore > homeScore) setPointSide = 'AWAY';
    } else {
      const homeWinsNext =
        (hardCap !== null && homeScore + 1 >= hardCap) ||
        (homeScore + 1 >= targetPoints && homeScore + 1 - awayScore >= 2);
      const awayWinsNext =
        (hardCap !== null && awayScore + 1 >= hardCap) ||
        (awayScore + 1 >= targetPoints && awayScore + 1 - homeScore >= 2);
      if (homeWinsNext && !awayWinsNext) setPointSide = 'HOME';
      else if (awayWinsNext && !homeWinsNext) setPointSide = 'AWAY';
    }
  }

  const shouldSwitchSides =
    switchSideAt !== null && !winnerSide && maxPts === switchSideAt && minPts < switchSideAt;

  let badgeText: string | null = null;
  if (winnerSide) {
    badgeText = 'ครบแต้มปิดเซ็ตแล้ว';
  } else if (shouldSwitchSides) {
    badgeText = `เปลี่ยนแดน (${switchSideAt} แต้ม)`;
  } else if (isDeuce) {
    badgeText =
      rule.id === 'SEPAK_TAKRAW'
        ? 'ดิวซ์ 14–14 (ตัดสินที่ 17 แต้ม · สลับเสิร์ฟทุกแต้ม)'
        : hardCap
          ? `ดิวซ์ (นำ 2 แต้ม · สูงสุด ${hardCap})`
          : 'ดิวซ์ (นำ 2 แต้มไม่จำกัด)';
  } else if (setPointSide) {
    badgeText = 'เซ็ตพอยต์';
  }

  return {
    setNumber,
    isDecidingSet,
    targetPoints,
    hardCap,
    isDeuce,
    winnerSide,
    setPointSide,
    shouldSwitchSides,
    switchSideAt,
    badgeText,
  };
}

export function getActiveSetScores(match: Match): SetScore[] {
  if (match.setScores && match.setScores.length > 0) {
    return match.setScores;
  }
  return [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }];
}

export function formatSetLine(s: SetScore): string {
  return `${s.homeScore}–${s.awayScore}`;
}

export function countSetsWonFromHistory(
  setScores: SetScore[],
  homeTeamId: string,
  awayTeamId: string,
): { homeSets: number; awaySets: number } {
  let homeSets = 0;
  let awaySets = 0;
  for (const s of setScores) {
    if (s.winnerTeamId === homeTeamId) homeSets += 1;
    else if (s.winnerTeamId === awayTeamId) awaySets += 1;
  }
  return { homeSets, awaySets };
}
