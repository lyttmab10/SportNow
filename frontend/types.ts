import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'ADMIN' | 'REFEREE' | 'VIEWER';
export type ScoreType = 'POINTS' | 'SETS' | 'TIME';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'FINISHED' | 'CANCELLED';
export type MatchResult = 'PENDING' | 'WIN' | 'LOSE' | 'DRAW';
export type AwardType = 'GOLD' | 'SILVER' | 'BRONZE' | 'CHAMPION' | 'SPECIAL';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface RoleDoc {
  id: UserRole;
  name: UserRole;
  labelTh: string;
  description: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Competition {
  id: string;
  name: string;
  categoryType: string;
  description: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  coverImage: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Sport {
  id: string;
  name: string;
  scoreType: ScoreType;
  teamSize: number;
  unit: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface Team {
  id: string;
  competitionId: string;
  name: string;
  colorCode: string;
  logoUrl: string;
  wins: number;
  draws: number;
  losses: number;
  totalPoints: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Athlete {
  id: string;
  studentId: string;
  fullName: string;
  gender: Gender;
  department: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface TeamAthlete {
  id: string;
  teamId: string;
  athleteId: string;
  athleteName: string;
  jerseyNumber: string;
  position: string;
  sportId?: string;
  sportName?: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface MatchParticipant {
  teamId: string;
  teamName: string;
  colorCode: string;
  score: number;
  result: MatchResult;
  pointsEarned: number;
}

export interface SetScore {
  setNumber: number;
  homeScore: number;
  awayScore: number;
  winnerTeamId: string;
}

export interface Match {
  id: string;
  competitionId: string;
  competitionName: string;
  categoryType: string;
  sportId: string;
  sportName: string;
  sportUnit: string;
  scoreType: ScoreType;
  roundName: string;
  status: MatchStatus;
  refereeId: string;
  refereeName: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  participants: MatchParticipant[];
  setScores?: SetScore[];
  currentPeriod?: number;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ScheduleRecord {
  id: string;
  matchId: string;
  matchDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  updatedAt?: Timestamp;
}

export interface MatchTeam {
  id: string;
  matchId: string;
  teamId: string;
  finalScore: number;
  result: MatchResult;
  pointsEarned: number;
  updatedAt?: Timestamp;
}

export interface ScoreLog {
  id: string;
  matchId: string;
  teamId: string;
  teamName: string;
  updatedBy: string;
  updatedByName: string;
  scoreChange: number;
  currentScore: number;
  note: string;
  createdAt?: Timestamp;
}

export interface Award {
  id: string;
  competitionId: string;
  competitionName: string;
  sportId: string;
  sportName: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  awardType: AwardType;
  awardName: string;
  createdBy: string;
  createdAt?: Timestamp;
}

export type AppTab = 'home' | 'live' | 'schedule' | 'standings' | 'awards' | 'manage';

export const CATEGORY_PRESETS = ['เฟื่องฟ้าเกมส์', 'มหาลัยราชภัฏนครปฐม', 'พ.จ.น.ก'] as const;

export const CATEGORY_SCOPE_LABELS: Record<string, string> = {
  'เฟื่องฟ้าเกมส์': 'ภายในโรงเรียน',
  'มหาลัยราชภัฏนครปฐม': 'ภายในมหาลัย',
  'พ.จ.น.ก': 'ระหว่างมหาลัย',
};

export const CATEGORY_SUB_LABELS: Record<string, string> = {
  'เฟื่องฟ้าเกมส์': 'เฟื่องฟ้าเกมส์',
  'มหาลัยราชภัฏนครปฐม': 'มรภ.นครปฐม',
  'พ.จ.น.ก': 'พ.จ.น.ก. สัมพันธ์',
};

export function getCategoryDisplayLabel(categoryType: string): string {
  const scope = CATEGORY_SCOPE_LABELS[categoryType];
  const sub = CATEGORY_SUB_LABELS[categoryType];
  if (scope && sub) return `${scope} (${sub})`;
  return categoryType;
}

export function getCategoryShortScope(categoryType: string): string {
  return CATEGORY_SCOPE_LABELS[categoryType] || categoryType;
}

export const USER_ROLES: readonly UserRole[] = ['VIEWER', 'REFEREE', 'ADMIN'] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'แอดมิน',
  REFEREE: 'ผู้นับคะแนน',
  VIEWER: 'ผู้ดูคะแนน',
};

export function normalizeUserRole(raw: unknown): UserRole {
  if (raw === 'ADMIN' || raw === 'REFEREE' || raw === 'VIEWER') return raw;
  return 'VIEWER';
}

export const SCORE_TYPE_LABELS: Record<ScoreType, string> = {
  POINTS: 'นับแต้ม',
  SETS: 'นับเซ็ต',
  TIME: 'จับเวลา',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  LIVE: 'กำลังแข่ง',
  UPCOMING: 'รอแข่ง',
  FINISHED: 'จบแล้ว',
  CANCELLED: 'ยกเลิก',
};

export const RESULT_LABELS: Record<MatchResult, string> = {
  PENDING: 'รอผล',
  WIN: 'ชนะ',
  LOSE: 'แพ้',
  DRAW: 'เสมอ',
};

export const AWARD_TYPE_LABELS: Record<AwardType, string> = {
  GOLD: 'เหรียญทอง',
  SILVER: 'เหรียญเงิน',
  BRONZE: 'เหรียญทองแดง',
  CHAMPION: 'ชนะเลิศรวม',
  SPECIAL: 'รางวัลพิเศษ',
};

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'ชาย',
  FEMALE: 'หญิง',
  OTHER: 'อื่นๆ',
};

export const CATEGORY_COVER_IMAGES: Record<string, string> = {
  'เฟื่องฟ้าเกมส์': '/assets/aistudio/Gemini_Generated_Image_04ea64bf73de547c_197485ce.jpeg',
  'มหาลัยราชภัฏนครปฐม': '/assets/aistudio/Gemini_Generated_Image_04ea64bf73de547c__1__3b0f6006.jpeg',
  'พ.จ.น.ก': '/assets/aistudio/Gemini_Generated_Image_04ea64bf73de547c__2__edd5ba86.jpeg',
};

export const HERO_BANNER_IMAGE = '/src/assets/images/arena_hero_dawn_1797785249713.jpg';

export const APP_BRAND_NAME = 'SPORTSNOW';
export const APP_LOGO_IMAGE = '/assets/aistudio/sportsnow_logo_transparent.png';
