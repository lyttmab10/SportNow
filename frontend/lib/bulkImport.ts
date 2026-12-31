import * as XLSX from 'xlsx';
import type { Athlete, Gender, Sport, Team, TeamAthlete } from '../types.ts';
import { cleanText, FIELD_LIMITS } from './validation.ts';

export type DuplicateReason = 'in_file' | 'in_system';

export interface ParsedTeamRow {
  tempId: string;
  name: string;
  colorCode: string;
  isDuplicate: boolean;
  duplicateReason?: DuplicateReason;
}

export interface ParsedAthleteRow {
  tempId: string;
  fullName: string;
  studentId: string;
  gender: Gender;
  department: string;
  teamNameRaw: string;
  matchedTeamId: string;
  matchedTeamName: string;
  jerseyNumber: string;
  position: string;
  sportNameRaw: string;
  matchedSportId: string;
  matchedSportName: string;
  isDuplicate: boolean;
  duplicateReason?: DuplicateReason;
  isMultiSport?: boolean;
  existingAthleteId?: string;
}

const DEFAULT_TEAM_PALETTE = [
  '#DC2626',
  '#2563EB',
  '#16A34A',
  '#EAB308',
  '#EC4899',
  '#7E22CE',
  '#B45309',
  '#0F766E',
  '#BE185D',
  '#1D4ED8',
  '#15803D',
  '#991B1B',
];

const THAI_COLOR_MAP: [string, string][] = [
  ['แดง', '#DC2626'],
  ['ชมพู', '#EC4899'],
  ['บานเย็น', '#EC4899'],
  ['ขาว', '#FFFFFF'],
  ['ฟ้า', '#2563EB'],
  ['น้ำเงิน', '#1D4ED8'],
  ['เหลือง', '#EAB308'],
  ['ทอง', '#CA8A04'],
  ['เขียว', '#16A34A'],
  ['มรกต', '#16A34A'],
  ['ม่วง', '#7E22CE'],
  ['ส้ม', '#EA580C'],
  ['น้ำตาล', '#92400E'],
  ['เทา', '#64748B'],
  ['ดำ', '#1E293B'],
  ['red', '#DC2626'],
  ['pink', '#EC4899'],
  ['white', '#FFFFFF'],
  ['blue', '#2563EB'],
  ['yellow', '#EAB308'],
  ['green', '#16A34A'],
  ['purple', '#7E22CE'],
  ['orange', '#EA580C'],
];

function makeTempId(idx: number): string {
  return `row_${idx}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeHeader(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-./()]/g, '');
}

function normalizeCompareText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function resolveTeamColor(rawColor: unknown, nameHint: string, idx: number): string {
  const s = String(rawColor ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    const [, r, g, b] = s;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const combined = `${s} ${nameHint}`.toLowerCase();
  for (const [kw, hex] of THAI_COLOR_MAP) {
    if (combined.includes(kw)) return hex;
  }
  return DEFAULT_TEAM_PALETTE[idx % DEFAULT_TEAM_PALETTE.length];
}

export function resolveGender(raw: unknown): Gender {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return 'OTHER';
  if (s === 'ชาย' || s === 'ช' || s === 'm' || s === 'male' || s.startsWith('นาย')) return 'MALE';
  if (s === 'หญิง' || s === 'ญ' || s === 'f' || s === 'female' || s.startsWith('นาง')) return 'FEMALE';
  return 'OTHER';
}

function inferGenderFromName(fullName: string): Gender {
  const s = fullName.trim();
  if (s.startsWith('นาย') || s.startsWith('ด.ช.')) return 'MALE';
  if (s.startsWith('นางสาว') || s.startsWith('น.ส.') || s.startsWith('นาง') || s.startsWith('ด.ญ.')) {
    return 'FEMALE';
  }
  return 'OTHER';
}

function splitLineColumns(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
  if (line.includes(',')) return line.split(',').map((c) => c.trim());
  if (line.includes('|')) return line.split('|').map((c) => c.trim());
  return [line.trim()];
}

interface SheetMatrix {
  name: string;
  rows: string[][];
}

async function readSpreadsheetSheets(file: File): Promise<SheetMatrix[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const cleaned = text.replace(/^\uFEFF/, '');
    const wb = XLSX.read(cleaned, { type: 'string' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    if (!firstSheet) return [];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });
    const rows = matrix
      .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []))
      .filter((row) => row.some((cell) => cell.length > 0));
    return rows.length > 0 ? [{ name: file.name, rows }] : [];
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheets: SheetMatrix[] = [];
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    const rows = matrix
      .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []))
      .filter((row) => row.some((cell) => cell.length > 0));
    if (rows.length > 0) sheets.push({ name: sheetName, rows });
  }
  return sheets;
}

async function readSpreadsheetRows(file: File): Promise<string[][]> {
  const sheets = await readSpreadsheetSheets(file);
  return sheets[0]?.rows ?? [];
}

function findColumnByPriority(
  headerNorms: string[],
  keywords: string[],
  excludeIdx: Set<number> = new Set(),
  excludeSubstrings: string[] = [],
  exactOnly = false,
): number {
  const isAllowed = (h: string, i: number) =>
    !excludeIdx.has(i) &&
    h.length > 0 &&
    !excludeSubstrings.some((ex) => h.includes(ex));

  // Pass 1: exact match by keyword priority
  for (const kw of keywords) {
    const idx = headerNorms.findIndex((h, i) => isAllowed(h, i) && h === kw);
    if (idx !== -1) return idx;
  }
  if (exactOnly) return -1;

  // Pass 2: substring match by keyword priority
  for (const kw of keywords) {
    const idx = headerNorms.findIndex((h, i) => isAllowed(h, i) && h.includes(kw));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseTeamMatrix(rows: string[][], existingNames: Set<string>): ParsedTeamRow[] {
  if (rows.length === 0) return [];
  const headerNorms = rows[0].map(normalizeHeader);
  const nameKeywords = ['ชื่อทีม', 'ชื่อคณะ', 'คณะสี', 'คณะ', 'ทีม', 'teamname', 'team', 'faculty', 'name'];
  const colorKeywords = ['โค้ดสี', 'สีประจำทีม', 'colorcode', 'color', 'hex', 'สี'];

  let nameIdx = findColumnByPriority(headerNorms, nameKeywords);
  let colorIdx = findColumnByPriority(
    headerNorms,
    colorKeywords,
    nameIdx >= 0 ? new Set([nameIdx]) : new Set(),
  );
  let startRow = 0;

  if (nameIdx !== -1 && rows.length > 1) {
    startRow = 1;
  } else {
    nameIdx = 0;
    colorIdx = rows[0].length > 1 ? 1 : -1;
    if (nameKeywords.includes(headerNorms[0])) {
      startRow = 1;
    }
  }

  const seenInBatch = new Set<string>();
  const out: ParsedTeamRow[] = [];
  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    const rawName = (row[nameIdx] ?? '').trim();
    if (!rawName) continue;
    const name = cleanText(rawName, FIELD_LIMITS.teamName);
    const key = normalizeCompareText(name);
    let duplicateReason: DuplicateReason | undefined;
    if (existingNames.has(key)) duplicateReason = 'in_system';
    else if (seenInBatch.has(key)) duplicateReason = 'in_file';
    seenInBatch.add(key);
    const rawColor = colorIdx >= 0 ? row[colorIdx] : '';
    const colorCode = resolveTeamColor(rawColor, name, out.length);
    out.push({
      tempId: makeTempId(i),
      name,
      colorCode,
      isDuplicate: Boolean(duplicateReason),
      duplicateReason,
    });
  }
  return out;
}

function matchTeamByName(rawTeam: string, teams: Team[]): Team | null {
  const q = normalizeCompareText(rawTeam);
  if (!q) return null;
  const exact = teams.find((t) => normalizeCompareText(t.name) === q);
  if (exact) return exact;
  const partial = teams.find((t) => {
    const tn = normalizeCompareText(t.name);
    return tn.includes(q) || q.includes(tn);
  });
  return partial ?? null;
}

const SPORT_SYNONYM_GROUPS: string[][] = [
  ['ฟุตซอล', 'futsal'],
  ['ฟุตบอล', 'football', 'soccer'],
  ['วอลเลย์บอลชายหาด', 'beach volleyball'],
  ['วอลเลย์บอล', 'วอลเลย์', 'volleyball', 'volley'],
  ['บาสเกตบอล', 'บาส', 'basketball', 'basket'],
  ['เซปักตะกร้อ', 'ตะกร้อ', 'takraw'],
  ['แบดมินตัน', 'แบด', 'badminton'],
  ['เทเบิลเทนนิส', 'ปิงปอง', 'table tennis', 'tabletennis', 'pingpong'],
  ['เปตอง', 'petanque', 'pétanque'],
  ['วิ่งผลัด', 'วิ่ง', 'กรีฑา', 'athletics', 'relay', 'sprint'],
  ['ว่ายน้ำ', 'ว่าย', 'swim'],
  ['อีสปอร์ต', 'esport', 'e-sport', 'esports'],
  ['ชักเย่อ', 'ชักคะเย่อ', 'tug of war'],
];

const PURE_GENDER_VALUES = new Set(['ชาย', 'หญิง', 'ช', 'ญ', 'm', 'f', 'male', 'female', 'ผสม', 'mix', 'mixed']);

export function matchSportByName(rawSport: string, sports: Sport[]): Sport | null {
  const q = normalizeCompareText(rawSport);
  if (!q || sports.length === 0) return null;

  // 1) Exact match
  const exact = sports.find((s) => normalizeCompareText(s.name) === q);
  if (exact) return exact;

  // 2) Text contains a registered sport name (pick longest match so "ฟุตซอล" beats shorter names)
  const contained = sports
    .map((s) => ({ sport: s, len: normalizeCompareText(s.name).length, name: normalizeCompareText(s.name) }))
    .filter((x) => x.len >= 2 && q.includes(x.name))
    .sort((a, b) => b.len - a.len);
  if (contained.length > 0) return contained[0].sport;

  // 3) Synonym / Thai-English alias match (ordered specific -> general)
  for (const group of SPORT_SYNONYM_GROUPS) {
    if (group.some((alias) => q.includes(alias))) {
      const matched = sports.find((s) => {
        const sn = normalizeCompareText(s.name);
        return group.some((alias) => sn.includes(alias));
      });
      if (matched) return matched;
    }
  }

  // 4) Registered sport name contains the query text (pick shortest sport name)
  if (q.length >= 2) {
    const reverseMatches = sports
      .map((s) => ({ sport: s, len: normalizeCompareText(s.name).length, name: normalizeCompareText(s.name) }))
      .filter((x) => x.name.includes(q))
      .sort((a, b) => a.len - b.len);
    if (reverseMatches.length > 0) return reverseMatches[0].sport;
  }

  return null;
}

function detectSportFromBannerRows(rows: string[][], headerRowIdx: number, sports: Sport[]): Sport | null {
  if (sports.length === 0) return null;
  const limit = headerRowIdx > 0 ? headerRowIdx : 0;
  for (let r = 0; r < limit; r++) {
    const row = rows[r];
    for (const cell of row) {
      const txt = cell.trim();
      if (!txt || PURE_GENDER_VALUES.has(txt.toLowerCase())) continue;
      const found = matchSportByName(txt, sports);
      if (found) return found;
    }
  }
  return null;
}

function detectAthleteHeaderRow(rows: string[][]): number {
  const headerTokens = [
    'ชื่อนามสกุล',
    'ชื่อสกุล',
    'ชื่อนักกีฬา',
    'รายชื่อ',
    'fullname',
    'firstname',
    'lastname',
    'นามสกุล',
    'ชื่อ',
    'รหัสนักศึกษา',
    'รหัสนักเรียน',
    'studentid',
    'เพศ',
    'gender',
    'เบอร์เสื้อ',
    'ตำแหน่ง',
    'สังกัดทีม',
    'ชื่อทีม',
    'ชนิดกีฬา',
    'ประเภทกีฬา',
    'กีฬา',
    'sport',
    'ลำดับ',
  ];
  const maxScan = Math.min(rows.length, 6);
  let bestRow = -1;
  let bestScore = 0;

  for (let r = 0; r < maxScan; r++) {
    const nonEmptyCells = rows[r].filter((c) => c.trim().length > 0);
    // Title banner rows typically have only 1 non-empty cell
    if (nonEmptyCells.length < 2 && rows.length > r + 1) continue;
    const norms = rows[r].map(normalizeHeader);
    let score = 0;
    for (const h of norms) {
      if (!h) continue;
      if (headerTokens.some((tok) => h === tok)) score += 3;
      else if (headerTokens.some((tok) => tok.length >= 3 && h.includes(tok))) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }
  return bestScore >= 2 ? bestRow : -1;
}

function parseAthleteMatrix(
  rows: string[][],
  existingAthletes: Athlete[],
  teams: Team[],
  sports: Sport[] = [],
  options?: {
    fallbackSport?: Sport | null;
    seenKeys?: Set<string>;
    idPrefix?: string;
  },
): ParsedAthleteRow[] {
  if (rows.length === 0) return [];
  const detectedHeaderRow = detectAthleteHeaderRow(rows);
  const bannerSport = detectSportFromBannerRows(rows, detectedHeaderRow, sports);
  const fallbackSport = bannerSport ?? options?.fallbackSport ?? null;

  const nonPersonNameExcludes = [
    'ทีม',
    'คณะ',
    'สาขา',
    'กีฬา',
    'รายการ',
    'โรงเรียน',
    'สถาบัน',
    'สี',
    'เล่น',
    'team',
    'faculty',
    'dept',
    'department',
    'sport',
    'school',
    'event',
    'nickname',
    'color',
  ];

  let startRow = 0;
  let prefixIdx = -1;
  let nameIdx = -1;
  let lastNameIdx = -1;
  let studentIdIdx = -1;
  let genderIdx = -1;
  let deptIdx = -1;
  let teamIdx = -1;
  let jerseyIdx = -1;
  let posIdx = -1;
  let sportIdx = -1;

  if (detectedHeaderRow !== -1 && rows.length > detectedHeaderRow + 1) {
    startRow = detectedHeaderRow + 1;
    const headerNorms = rows[detectedHeaderRow].map(normalizeHeader);
    const used = new Set<number>();

    teamIdx = findColumnByPriority(headerNorms, ['ชื่อทีม', 'สังกัดทีม', 'ทีม', 'teamname', 'team']);
    if (teamIdx !== -1) used.add(teamIdx);

    prefixIdx = findColumnByPriority(headerNorms, ['คำนำหน้าชื่อ', 'คำนำหน้า', 'title', 'prefix'], used);
    if (prefixIdx !== -1) used.add(prefixIdx);

    // Check explicit full-name columns first
    nameIdx = findColumnByPriority(
      headerNorms,
      ['ชื่อนามสกุล', 'ชื่อสกุล', 'ชื่อนักกีฬา', 'รายชื่อนักกีฬา', 'fullname', 'athletename', 'รายชื่อ'],
      used,
      nonPersonNameExcludes,
    );

    // Otherwise check split first-name / last-name columns
    if (nameIdx === -1) {
      const firstNameIdx = findColumnByPriority(
        headerNorms,
        ['ชื่อจริง', 'ชื่อตัว', 'firstname', 'fname', 'ชื่อ', 'name'],
        used,
        nonPersonNameExcludes,
      );
      if (firstNameIdx !== -1) {
        nameIdx = firstNameIdx;
        used.add(firstNameIdx);
        lastNameIdx = findColumnByPriority(
          headerNorms,
          ['นามสกุล', 'สกุล', 'lastname', 'surname', 'lname'],
          used,
          nonPersonNameExcludes,
        );
        if (lastNameIdx !== -1) used.add(lastNameIdx);
      }
    } else {
      used.add(nameIdx);
    }

    studentIdIdx = findColumnByPriority(
      headerNorms,
      ['รหัสนักศึกษา', 'รหัสนักเรียน', 'รหัสประจำตัว', 'เลขประจำตัว', 'studentid', 'รหัส', 'id'],
      used,
      ['ทีม', 'คณะ', 'กีฬา', 'รายการ', 'แมตช์', 'team', 'sport', 'match', 'comp'],
    );
    if (studentIdIdx !== -1) used.add(studentIdIdx);

    genderIdx = findColumnByPriority(headerNorms, ['เพศ', 'gender', 'sex'], used);
    if (genderIdx !== -1) used.add(genderIdx);

    deptIdx = findColumnByPriority(
      headerNorms,
      ['คณะสาขา', 'สาขาวิชา', 'สาขา', 'คณะ', 'ห้องเรียน', 'ชั้นห้อง', 'ห้อง', 'department', 'dept', 'faculty', 'class'],
      used,
      ['ทีม', 'team'],
    );
    if (deptIdx !== -1) used.add(deptIdx);

    jerseyIdx = findColumnByPriority(
      headerNorms,
      ['เบอร์เสื้อ', 'หมายเลขเสื้อ', 'หมายเลข', 'เบอร์', 'jerseynumber', 'jersey', 'shirtnumber', 'number'],
      used,
      ['โทร', 'ติดต่อ', 'phone', 'tel', 'ลำดับ', 'no'],
    );
    if (jerseyIdx !== -1) used.add(jerseyIdx);

    posIdx = findColumnByPriority(headerNorms, ['ตำแหน่ง', 'position', 'pos'], used);
    if (posIdx !== -1) used.add(posIdx);

    sportIdx = findColumnByPriority(
      headerNorms,
      [
        'ชนิดกีฬา',
        'ประเภทกีฬา',
        'ชื่อกีฬา',
        'กีฬาที่แข่งขัน',
        'กีฬา',
        'sportname',
        'sport',
        'ประเภทการแข่งขัน',
        'รายการแข่งขัน',
        'รายการ',
        'แข่งขัน',
        'event',
        'category',
        'ประเภท',
      ],
      used,
      ['รหัส', 'id', 'เพศ', 'ทีม', 'ลำดับ'],
    );
    if (sportIdx !== -1) used.add(sportIdx);

    // If header had columns like รหัส / เบอร์ but no matched name column, avoid index-column "ลำดับ"
    if (nameIdx === -1) {
      const seqIdx = findColumnByPriority(headerNorms, ['ลำดับ', 'ลำดับที่', 'no', 'num', 'index']);
      nameIdx = rows[detectedHeaderRow].findIndex(
        (_, i) => i !== seqIdx && !used.has(i),
      );
      if (nameIdx === -1) nameIdx = 0;
    }
  } else {
    // Headerless fallback: name | studentId | gender | department | team | jersey | position
    nameIdx = 0;
    studentIdIdx = rows[0].length > 1 ? 1 : -1;
    genderIdx = rows[0].length > 2 ? 2 : -1;
    deptIdx = rows[0].length > 3 ? 3 : -1;
    teamIdx = rows[0].length > 4 ? 4 : -1;
    jerseyIdx = rows[0].length > 5 ? 5 : -1;
    posIdx = rows[0].length > 6 ? 6 : -1;
  }

  const existingByKey = new Map<string, Athlete>();
  const existingByName = new Map<string, Athlete>();
  for (const a of existingAthletes) {
    const nName = normalizeCompareText(a.fullName);
    const nId = normalizeCompareText(a.studentId || '');
    existingByKey.set(`${nName}|${nId}`, a);
    if (!existingByName.has(nName)) existingByName.set(nName, a);
  }
  const seenKeys = options?.seenKeys ?? new Set<string>();
  const idPrefix = options?.idPrefix ?? '';

  const out: ParsedAthleteRow[] = [];
  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    const prefix = prefixIdx >= 0 ? (row[prefixIdx] ?? '').trim() : '';
    const firstPart = (row[nameIdx] ?? '').trim();
    const lastPart = lastNameIdx >= 0 ? (row[lastNameIdx] ?? '').trim() : '';
    const firstWithPrefix =
      prefix && /^(นาย|นางสาว|น\.ส\.|นาง|ด\.ช\.|ด\.ญ\.)$/.test(prefix)
        ? `${prefix}${firstPart}`
        : [prefix, firstPart].filter(Boolean).join(' ');
    const rawName = [firstWithPrefix, lastPart].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (!rawName) continue;
    // Skip obvious footer summary rows like "รวมทั้งหมด" / "หมายเหตุ"
    if (/^(รวม|หมายเหตุ|ลงชื่อ|total|summary)/i.test(rawName)) continue;

    const fullName = cleanText(rawName, FIELD_LIMITS.fullName);
    const studentId = studentIdIdx >= 0 ? cleanText(row[studentIdIdx] ?? '', FIELD_LIMITS.studentId) : '';
    const rawGender = genderIdx >= 0 ? row[genderIdx] : '';
    const gender: Gender = rawGender ? resolveGender(rawGender) : inferGenderFromName(fullName);
    const department = deptIdx >= 0 ? cleanText(row[deptIdx] ?? '', FIELD_LIMITS.department) : '';
    const teamNameRaw = teamIdx >= 0 ? cleanText(row[teamIdx] ?? '', FIELD_LIMITS.teamName) : '';
    const matchedTeam = teamNameRaw ? matchTeamByName(teamNameRaw, teams) : null;
    const jerseyNumber = jerseyIdx >= 0 ? cleanText(row[jerseyIdx] ?? '', FIELD_LIMITS.jerseyNumber) : '';
    const position = posIdx >= 0 ? cleanText(row[posIdx] ?? '', FIELD_LIMITS.position) : '';
    const rawSportCell = sportIdx >= 0 ? cleanText(row[sportIdx] ?? '', FIELD_LIMITS.sportName) : '';
    const isPureGenderCell = Boolean(rawSportCell && PURE_GENDER_VALUES.has(rawSportCell.toLowerCase()));
    const cellSportRaw = isPureGenderCell ? '' : rawSportCell;
    const matchedCellSport = cellSportRaw ? matchSportByName(cellSportRaw, sports) : null;
    const effectiveMatchedSport = matchedCellSport ?? (!cellSportRaw ? fallbackSport : null);
    const sportNameRaw = cellSportRaw || (fallbackSport ? fallbackSport.name : '');

    const nName = normalizeCompareText(fullName);
    const nId = normalizeCompareText(studentId);
    const personKey = `${nName}|${nId}`;
    const sportKey = effectiveMatchedSport?.id || normalizeCompareText(sportNameRaw);
    const key = `${personKey}|${matchedTeam?.id ?? ''}|${sportKey}`;
    const existingMatch =
      existingByKey.get(personKey) ?? (!studentId ? existingByName.get(nName) : undefined);

    let duplicateReason: DuplicateReason | undefined;
    if (seenKeys.has(key)) {
      duplicateReason = 'in_file';
    }
    seenKeys.add(key);

    out.push({
      tempId: `${idPrefix}${makeTempId(i)}`,
      fullName,
      studentId,
      gender,
      department,
      teamNameRaw,
      matchedTeamId: matchedTeam?.id ?? '',
      matchedTeamName: matchedTeam?.name ?? '',
      jerseyNumber,
      position,
      sportNameRaw,
      matchedSportId: effectiveMatchedSport?.id ?? '',
      matchedSportName: effectiveMatchedSport?.name ?? '',
      isDuplicate: Boolean(duplicateReason),
      duplicateReason,
      existingAthleteId: existingMatch?.id,
    });
  }
  return out;
}

export function evaluateAthleteDuplicates(
  rows: ParsedAthleteRow[],
  existingAthletes: Athlete[],
  existingMemberships: TeamAthlete[],
  defaultTeamId: string,
  defaultSportId: string,
): ParsedAthleteRow[] {
  const existingAthByKey = new Map<string, Athlete>();
  const existingAthByName = new Map<string, Athlete>();
  for (const a of existingAthletes) {
    const nName = normalizeCompareText(a.fullName);
    const nId = normalizeCompareText(a.studentId || '');
    existingAthByKey.set(`${nName}|${nId}`, a);
    if (!existingAthByName.has(nName)) existingAthByName.set(nName, a);
  }

  // Track existing active memberships by athleteId + teamId + sportKey
  // (plus fallback by athleteName + teamId + sportKey)
  const existingMemberKeys = new Set<string>();
  const existingMemberSportByPersonTeam = new Map<string, Set<string>>();
  for (const m of existingMemberships) {
    const sKey = m.sportId || normalizeCompareText(m.sportName || '');
    const nName = normalizeCompareText(m.athleteName);
    existingMemberKeys.add(`id:${m.athleteId}|${m.teamId}|${sKey}`);
    existingMemberKeys.add(`name:${nName}|${m.teamId}|${sKey}`);
    const ptKey = `id:${m.athleteId}|${m.teamId}`;
    if (!existingMemberSportByPersonTeam.has(ptKey)) {
      existingMemberSportByPersonTeam.set(ptKey, new Set());
    }
    existingMemberSportByPersonTeam.get(ptKey)!.add(sKey);
  }

  // First pass: count how many distinct sports each person+team has inside this batch
  const sportsByPersonTeamInFile = new Map<string, Set<string>>();
  for (const r of rows) {
    const nName = normalizeCompareText(r.fullName);
    const nId = normalizeCompareText(r.studentId || '');
    const effectiveTeamId = r.matchedTeamId || (!r.teamNameRaw ? defaultTeamId : '');
    const effectiveSportKey =
      r.matchedSportId || defaultSportId || normalizeCompareText(r.sportNameRaw || '');
    const ptKey = `${nName}|${nId}|${effectiveTeamId}`;
    if (!sportsByPersonTeamInFile.has(ptKey)) {
      sportsByPersonTeamInFile.set(ptKey, new Set());
    }
    sportsByPersonTeamInFile.get(ptKey)!.add(effectiveSportKey);
  }

  const seenInFile = new Set<string>();
  return rows.map((r) => {
    const nName = normalizeCompareText(r.fullName);
    const nId = normalizeCompareText(r.studentId || '');
    const personKey = `${nName}|${nId}`;
    const existingMatch =
      r.existingAthleteId
        ? existingAthletes.find((a) => a.id === r.existingAthleteId)
        : (existingAthByKey.get(personKey) ?? (!r.studentId ? existingAthByName.get(nName) : undefined));

    const effectiveTeamId = r.matchedTeamId || (!r.teamNameRaw ? defaultTeamId : '');
    const effectiveSportKey =
      r.matchedSportId || defaultSportId || normalizeCompareText(r.sportNameRaw || '');

    const inFileKey = `${personKey}|${effectiveTeamId}|${effectiveSportKey}`;
    const alreadyInTeamSport = effectiveTeamId
      ? Boolean(
          (existingMatch &&
            existingMemberKeys.has(`id:${existingMatch.id}|${effectiveTeamId}|${effectiveSportKey}`)) ||
            existingMemberKeys.has(`name:${nName}|${effectiveTeamId}|${effectiveSportKey}`),
        )
      : false;

    let duplicateReason: DuplicateReason | undefined;
    if (seenInFile.has(inFileKey)) {
      duplicateReason = 'in_file';
    } else if (alreadyInTeamSport) {
      duplicateReason = 'in_system';
    }
    seenInFile.add(inFileKey);

    const fileSportsCount = sportsByPersonTeamInFile.get(`${personKey}|${effectiveTeamId}`)?.size ?? 0;
    const existingSportsForPersonTeam = existingMatch && effectiveTeamId
      ? existingMemberSportByPersonTeam.get(`id:${existingMatch.id}|${effectiveTeamId}`)
      : undefined;
    const isMultiSport =
      fileSportsCount > 1 ||
      Boolean(
        existingSportsForPersonTeam &&
          existingSportsForPersonTeam.size > 0 &&
          !existingSportsForPersonTeam.has(effectiveSportKey),
      );

    return {
      ...r,
      existingAthleteId: existingMatch?.id ?? r.existingAthleteId,
      isDuplicate: Boolean(duplicateReason),
      duplicateReason,
      isMultiSport,
    };
  });
}

export async function parseTeamsFromFile(
  file: File,
  existingTeamsInComp: Team[],
): Promise<ParsedTeamRow[]> {
  const rows = await readSpreadsheetRows(file);
  const existingNames = new Set(existingTeamsInComp.map((t) => normalizeCompareText(t.name)));
  return parseTeamMatrix(rows, existingNames);
}

export function parseTeamsFromText(
  text: string,
  existingTeamsInComp: Team[],
): ParsedTeamRow[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(splitLineColumns);
  const existingNames = new Set(existingTeamsInComp.map((t) => normalizeCompareText(t.name)));
  return parseTeamMatrix(rows, existingNames);
}

export function inferSingleSportIdFromRows(rows: ParsedAthleteRow[]): string {
  const ids = new Set(rows.map((r) => r.matchedSportId).filter(Boolean));
  if (ids.size === 1) return Array.from(ids)[0];
  return '';
}

export async function parseAthletesFromFile(
  file: File,
  existingAthletes: Athlete[],
  teams: Team[],
  sports: Sport[] = [],
): Promise<ParsedAthleteRow[]> {
  const sheets = await readSpreadsheetSheets(file);
  if (sheets.length === 0) return [];
  const fileNameNoExt = file.name.replace(/\.[^.]+$/, '');
  const fileNameSport = matchSportByName(fileNameNoExt, sports);
  const seenKeys = new Set<string>();
  const allRows: ParsedAthleteRow[] = [];

  for (let s = 0; s < sheets.length; s++) {
    const sheet = sheets[s];
    const sheetSport = matchSportByName(sheet.name, sports);
    const parsed = parseAthleteMatrix(sheet.rows, existingAthletes, teams, sports, {
      fallbackSport: sheetSport ?? fileNameSport,
      seenKeys,
      idPrefix: sheets.length > 1 ? `s${s}_` : '',
    });
    allRows.push(...parsed);
  }
  return allRows;
}

export function parseAthletesFromText(
  text: string,
  existingAthletes: Athlete[],
  teams: Team[],
  sports: Sport[] = [],
): ParsedAthleteRow[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(splitLineColumns);
  return parseAthleteMatrix(rows, existingAthletes, teams, sports);
}

export function downloadTeamTemplateXlsx(): void {
  const data = [
    ['ชื่อทีม', 'สี'],
    ['คณะเทคโนโลยีสารสนเทศ', '#0284C7'],
    ['คณะนิติศาสตร์', '#6D28D9'],
    ['คณะศิลปกรรมศาสตร์', '#EA580C'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 28 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อทีม');
  XLSX.writeFile(wb, 'ตัวอย่างนำเข้าทีม_คณะ.xlsx');
}

export function downloadAthleteTemplateXlsx(): void {
  const data = [
    ['ชื่อ-นามสกุล', 'รหัสนักศึกษา', 'เพศ', 'คณะ/ห้อง', 'ชื่อทีม', 'กีฬา', 'เบอร์เสื้อ', 'ตำแหน่ง'],
    ['นายสมชาย ใจดี', '674259101', 'ชาย', 'ครุศาสตร์', 'ครุศาสตร์', 'ฟุตบอล', '10', 'กองหน้า'],
    ['นางสาวสุดา รักเรียน', '674259102', 'หญิง', 'วิทยาศาสตร์ฯ', 'วิทยาศาสตร์ฯ', 'วอลเลย์บอล', '7', 'ตัวเซต (Setter)'],
    ['นายธนกร กล้าหาญ', '674259103', 'ชาย', 'ม.5/1', 'สีแดงทับทิม (เฟื่องฟ้า)', 'ฟุตซอล', '4', 'ตัวรับ (ฟิกโซ)'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 15 },
    { wch: 8 },
    { wch: 16 },
    { wch: 24 },
    { wch: 16 },
    { wch: 10 },
    { wch: 16 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อนักกีฬา');
  XLSX.writeFile(wb, 'ตัวอย่างนำเข้านักกีฬา.xlsx');
}
