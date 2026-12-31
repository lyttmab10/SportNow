export interface TeamMeta {
  badgeCode?: string;
  shortName: string;
  subName: string;
  fullName: string;
  badgeBg?: string;
  badgeText?: string;
  swatchColor: string;
  swatchBorder: string;
  readableTextColor: string;
  scope?: 'school' | 'university' | 'inter';
}

interface TeamMetaPreset extends Omit<TeamMeta, 'swatchColor' | 'swatchBorder'> {
  matchNames: string[];
  colorCode: string;
  borderColor?: string;
}

const TEAM_PRESETS: TeamMetaPreset[] = [
  // 1. ภายในโรงเรียน (เฟื่องฟ้าเกมส์) — 6 คณะสี
  {
    matchNames: ['สีแดงทับทิม (เฟื่องฟ้า)', 'สีแดงทับทิม', 'สีแดง (ทับทิมเฟื่องฟ้า)'],
    shortName: 'สีแดงทับทิม',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีแดงทับทิม (เฟื่องฟ้า)',
    colorCode: '#DC2626',
    readableTextColor: '#B91C1C',
    scope: 'school',
  },
  {
    matchNames: ['สีชมพูบานเย็น (เฟื่องฟ้า)', 'สีชมพูบานเย็น', 'สีชมพู (บานเย็นเฟื่องฟ้า)'],
    shortName: 'สีชมพูบานเย็น',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีชมพูบานเย็น (เฟื่องฟ้า)',
    colorCode: '#EC4899',
    readableTextColor: '#BE185D',
    scope: 'school',
  },
  {
    matchNames: ['สีขาวพิสุทธิ์ (เฟื่องฟ้า)', 'สีขาวพิสุทธิ์', 'สีขาว (พิสุทธิ์เฟื่องฟ้า)'],
    shortName: 'สีขาวพิสุทธิ์',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)',
    colorCode: '#FFFFFF',
    borderColor: '#CBD5E1',
    readableTextColor: '#475569',
    scope: 'school',
  },
  {
    matchNames: ['สีฟ้าไพลิน (เฟื่องฟ้า)', 'สีฟ้าไพลิน'],
    shortName: 'สีฟ้าไพลิน',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีฟ้าไพลิน (เฟื่องฟ้า)',
    colorCode: '#2563EB',
    readableTextColor: '#1D4ED8',
    scope: 'school',
  },
  {
    matchNames: ['สีเหลืองบุษราคัม (เฟื่องฟ้า)', 'สีเหลืองบุษราคัม'],
    shortName: 'สีเหลืองบุษราคัม',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)',
    colorCode: '#EAB308',
    borderColor: '#CA8A04',
    readableTextColor: '#A16207',
    scope: 'school',
  },
  {
    matchNames: ['สีเขียวมรกต (เฟื่องฟ้า)', 'สีเขียวมรกต'],
    shortName: 'สีเขียวมรกต',
    subName: 'เฟื่องฟ้า',
    fullName: 'สีเขียวมรกต (เฟื่องฟ้า)',
    colorCode: '#16A34A',
    readableTextColor: '#15803D',
    scope: 'school',
  },

  // 2. ภายในมหาลัย (ระหว่างคณะ) — 5 คณะ
  {
    matchNames: ['คณะครุศาสตร์', 'ครุศาสตร์'],
    badgeCode: 'ครุ',
    shortName: 'ครุศาสตร์',
    subName: 'คณะครุศาสตร์',
    fullName: 'คณะครุศาสตร์',
    badgeBg: '#DBEAFE',
    badgeText: '#1D4ED8',
    colorCode: '#1D4ED8',
    readableTextColor: '#1D4ED8',
    scope: 'university',
  },
  {
    matchNames: ['คณะวิทยาศาสตร์และเทคโนโลยี', 'คณะวิทยาศาสตร์ฯ', 'วิทยาศาสตร์ฯ'],
    badgeCode: 'วท.',
    shortName: 'วิทยาศาสตร์ฯ',
    subName: 'คณะวิทยาศาสตร์และเทคโนโลยี',
    fullName: 'คณะวิทยาศาสตร์และเทคโนโลยี',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309',
    colorCode: '#B45309',
    readableTextColor: '#B45309',
    scope: 'university',
  },
  {
    matchNames: ['คณะมนุษยศาสตร์และสังคมศาสตร์', 'คณะมนุษยศาสตร์ฯ', 'มนุษยศาสตร์ฯ'],
    badgeCode: 'มส.',
    shortName: 'มนุษยศาสตร์ฯ',
    subName: 'คณะมนุษยศาสตร์และสังคมศาสตร์',
    fullName: 'คณะมนุษยศาสตร์และสังคมศาสตร์',
    badgeBg: '#FCE7F3',
    badgeText: '#BE185D',
    colorCode: '#BE185D',
    readableTextColor: '#BE185D',
    scope: 'university',
  },
  {
    matchNames: ['คณะวิทยาการจัดการ', 'วิทยาการจัดการ'],
    badgeCode: 'วจก.',
    shortName: 'วิทยาการจัดการ',
    subName: 'คณะวิทยาการจัดการ',
    fullName: 'คณะวิทยาการจัดการ',
    badgeBg: '#DCFCE7',
    badgeText: '#15803D',
    colorCode: '#15803D',
    readableTextColor: '#15803D',
    scope: 'university',
  },
  {
    matchNames: ['คณะพยาบาลศาสตร์', 'พยาบาลศาสตร์'],
    badgeCode: 'พย.',
    shortName: 'พยาบาลศาสตร์',
    subName: 'คณะพยาบาลศาสตร์',
    fullName: 'คณะพยาบาลศาสตร์',
    badgeBg: '#F3E8FF',
    badgeText: '#7E22CE',
    colorCode: '#7E22CE',
    readableTextColor: '#7E22CE',
    scope: 'university',
  },

  // 3. ระหว่างมหาลัย (พ.จ.น.ก. สัมพันธ์) — 4 มหาวิทยาลัย
  {
    matchNames: ['มหาวิทยาลัยราชภัฏนครปฐม', 'มรภ.นครปฐม'],
    badgeCode: 'NPRU',
    shortName: 'มรภ.นครปฐม',
    subName: 'มหาวิทยาลัยราชภัฏนครปฐม',
    fullName: 'มหาวิทยาลัยราชภัฏนครปฐม',
    badgeBg: '#FEE2E2',
    badgeText: '#991B1B',
    colorCode: '#991B1B',
    readableTextColor: '#9B2830',
    scope: 'inter',
  },
  {
    matchNames: ['มหาวิทยาลัยราชภัฏกาญจนบุรี', 'มรภ.กาญจนบุรี'],
    badgeCode: 'KRU',
    shortName: 'มรภ.กาญจนบุรี',
    subName: 'มหาวิทยาลัยราชภัฏกาญจนบุรี',
    fullName: 'มหาวิทยาลัยราชภัฏกาญจนบุรี',
    badgeBg: '#FCE7F3',
    badgeText: '#9D174D',
    colorCode: '#9D174D',
    readableTextColor: '#9D174D',
    scope: 'inter',
  },
  {
    matchNames: ['มหาวิทยาลัยราชภัฏหมู่บ้านจอมบึง', 'มรภ.หมู่บ้านจอมบึง'],
    badgeCode: 'MCRU',
    shortName: 'มรภ.หมู่บ้านจอมบึง',
    subName: 'มหาวิทยาลัยราชภัฏหมู่บ้านจอมบึง',
    fullName: 'มหาวิทยาลัยราชภัฏหมู่บ้านจอมบึง',
    badgeBg: '#F3E8EB',
    badgeText: '#6E2C3B',
    colorCode: '#6E2C3B',
    readableTextColor: '#6E2C3B',
    scope: 'inter',
  },
  {
    matchNames: ['มหาวิทยาลัยราชภัฏเพชรบุรี', 'มรภ.เพชรบุรี'],
    badgeCode: 'PBRU',
    shortName: 'มรภ.เพชรบุรี',
    subName: 'มหาวิทยาลัยราชภัฏเพชรบุรี',
    fullName: 'มหาวิทยาลัยราชภัฏเพชรบุรี',
    badgeBg: '#FFEDD5',
    badgeText: '#9A3412',
    colorCode: '#9A3412',
    readableTextColor: '#9A3412',
    scope: 'inter',
  },
];

const BY_NAME = new Map<string, TeamMetaPreset>();
for (const preset of TEAM_PRESETS) {
  for (const alias of preset.matchNames) {
    BY_NAME.set(alias.trim(), preset);
  }
}

export function splitTeamDisplayName(fullName: string): { main: string; sub: string } {
  const trimmed = fullName.trim();
  const match = /^(.+?)\s*\((.+?)\)\s*$/.exec(trimmed);
  if (match) {
    return { main: match[1].trim(), sub: match[2].trim() };
  }
  return { main: trimmed, sub: '' };
}

function isVeryLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.78;
}

export function getTeamMeta(rawName: string, fallbackHex = '#94262E'): TeamMeta {
  const trimmed = rawName.trim();
  const split = splitTeamDisplayName(trimmed);
  const preset = BY_NAME.get(trimmed) || BY_NAME.get(split.main);

  if (preset) {
    return {
      badgeCode: preset.badgeCode,
      shortName: preset.shortName,
      subName: preset.subName,
      fullName: preset.fullName,
      badgeBg: preset.badgeBg,
      badgeText: preset.badgeText,
      swatchColor: preset.colorCode,
      swatchBorder: preset.borderColor || (isVeryLightHex(preset.colorCode) ? '#CBD5E1' : 'rgba(0,0,0,0.12)'),
      readableTextColor: preset.readableTextColor,
      scope: preset.scope,
    };
  }

  const safeColor = fallbackHex || '#94262E';
  return {
    shortName: split.main,
    subName: split.sub,
    fullName: trimmed,
    swatchColor: safeColor,
    swatchBorder: isVeryLightHex(safeColor) ? '#CBD5E1' : 'rgba(0,0,0,0.12)',
    readableTextColor: isVeryLightHex(safeColor) ? '#475569' : safeColor,
  };
}
