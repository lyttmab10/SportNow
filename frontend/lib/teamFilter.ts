import { getTeamMeta, splitTeamDisplayName } from './teamMeta.ts';
import type { Athlete, Team, TeamAthlete } from '../types.ts';

/**
 * Cleanly normalizes a Thai/English faculty, color-house, or team label
 * for strict comparison so matching never leaks across faculties.
 */
export function normalizeTeamToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(คณะ|ทีม|กลุ่ม)\s*/g, '')
    .replace(/ฯ/g, '')
    .replace(/[.·\-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts normalized candidate tokens representing a specific team/faculty
 * (e.g. badgeCode "ครุ" / "NPRU", shortName "ครุศาสตร์", fullName "คณะครุศาสตร์").
 */
export function getTeamMatchTokens(team: Pick<Team, 'name' | 'colorCode'>): string[] {
  const meta = getTeamMeta(team.name, team.colorCode);
  const split = splitTeamDisplayName(team.name);

  const rawCandidates = [
    team.name,
    split.main,
    meta.shortName,
    meta.fullName,
    meta.badgeCode || '',
  ];

  const tokens = new Set<string>();
  for (const raw of rawCandidates) {
    const cleaned = normalizeTeamToken(raw);
    if (cleaned.length >= 2) {
      tokens.add(cleaned);
    }
  }
  return Array.from(tokens);
}

/**
 * Extracts normalized faculty/prefix tokens from an athlete's department field
 * (e.g. "วท. · วิศวกรรมซอฟต์แวร์" -> ["วท", "วิศวกรรมซอฟต์แวร์"]).
 * Also captures parenthetical codes like "มรภ.นครปฐม (NPRU)" -> ["มรภ นครปฐม", "npru"].
 */
export function getDepartmentMatchTokens(department: string): {
  full: string;
  primary: string;
  parenCodes: string[];
} {
  const raw = (department || '').trim();
  const parenCodes: string[] = [];
  const parenRegex = /\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = parenRegex.exec(raw)) !== null) {
    const code = normalizeTeamToken(match[1]);
    if (code.length >= 2) parenCodes.push(code);
  }

  const firstSegment = raw.split(/[·|/]/)[0] || raw;
  return {
    full: normalizeTeamToken(raw),
    primary: normalizeTeamToken(firstSegment),
    parenCodes,
  };
}

/**
 * Returns true strictly when an athlete's department matches the given team/faculty.
 * Guarantees no cross-faculty leakage (e.g., ครุศาสตร์ never matches วิทยาศาสตร์ฯ).
 */
export function athleteMatchesTeam(
  athlete: Pick<Athlete, 'department'>,
  team: Pick<Team, 'name' | 'colorCode'>,
): boolean {
  const deptRaw = (athlete.department || '').trim();
  if (!deptRaw) return false;

  const teamTokens = getTeamMatchTokens(team);
  if (teamTokens.length === 0) return false;

  const dept = getDepartmentMatchTokens(deptRaw);

  for (const token of teamTokens) {
    if (dept.primary === token || dept.full === token) {
      return true;
    }
    if (dept.parenCodes.includes(token)) {
      return true;
    }
  }

  // Fallback for custom user-entered team names of meaningful length (>= 4 chars)
  // that appear as a clear prefix before department details.
  for (const token of teamTokens) {
    if (token.length >= 4 && dept.primary.startsWith(`${token} `)) {
      return true;
    }
  }

  return false;
}

/**
 * Filters athletes to strictly those matching the selected team/faculty
 * who are NOT already assigned to that team.
 */
export function getUnassignedMatchingAthletes(
  athletes: Athlete[],
  team: Team | null,
  currentRoster: TeamAthlete[],
): Athlete[] {
  if (!team) return [];
  const assignedIds = new Set(currentRoster.map((m) => m.athleteId));
  return athletes.filter((a) => !assignedIds.has(a.id) && athleteMatchesTeam(a, team));
}

/**
 * Formats a concise competition level label for the Teams & Athletes panel
 * without any มรภ.นครปฐม / มรน. heading noise.
 */
export function getCleanTeamLevelLabel(categoryType: string): string {
  const trimmed = (categoryType || '').trim();
  if (trimmed === 'เฟื่องฟ้าเกมส์') return 'เฟื่องฟ้าเกมส์';
  if (trimmed === 'มหาลัยราชภัฏนครปฐม') return 'ภายในมหาลัย';
  if (trimmed === 'พ.จ.น.ก') return 'พ.จ.น.ก. สัมพันธ์';
  return trimmed
    .replace(/มรภ\.\s*นครปฐม/g, '')
    .replace(/มรน\.\s*/g, '')
    .replace(/มหาวิทยาลัยราชภัฏนครปฐม/g, 'ภายในมหาลัย')
    .replace(/มหาลัยราชภัฏนครปฐม/g, 'ภายในมหาลัย')
    .replace(/\s+/g, ' ')
    .trim() || 'ทั่วไป';
}

/**
 * Formats a team's competition subtitle without มรน. / มรภ.นครปฐม headings.
 */
export function getCleanCompetitionTitle(name: string, categoryType: string): string {
  const level = getCleanTeamLevelLabel(categoryType);
  if (categoryType === 'มหาลัยราชภัฏนครปฐม') {
    return level;
  }
  const stripped = (name || '')
    .replace(/กีฬามหาลัยราชภัฏนครปฐม\s*/g, '')
    .replace(/มหาวิทยาลัยราชภัฏนครปฐม\s*/g, '')
    .replace(/มรภ\.\s*นครปฐม\s*/g, '')
    .replace(/มรน\.\s*/g, '')
    .trim();
  return stripped || level;
}
