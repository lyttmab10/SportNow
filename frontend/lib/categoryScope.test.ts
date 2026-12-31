import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CATEGORIES,
  filterAwardsByCategory,
  filterCompetitionsByCategory,
  filterMatchesByCategory,
  filterTeamsByCategory,
  formatScopeHeadingLabel,
  normalizeSelectedCategory,
} from './categoryScope';
import type { Award, Competition, Match, Team } from '../types';

const comps: Competition[] = [
  {
    id: 'c-school',
    name: 'เฟื่องฟ้าเกมส์ 2569',
    categoryType: 'เฟื่องฟ้าเกมส์',
    description: '',
    startDate: '2026-12-01',
    endDate: '2026-12-05',
    isActive: true,
    coverImage: '',
    createdBy: 'u1',
  },
  {
    id: 'c-uni',
    name: 'กีฬามหาวิทยาลัย',
    categoryType: 'มหาลัยราชภัฏนครปฐม',
    description: '',
    startDate: '2026-12-10',
    endDate: '2026-12-15',
    isActive: true,
    coverImage: '',
    createdBy: 'u1',
  },
];

const teams: Team[] = [
  {
    id: 't1',
    competitionId: 'c-school',
    name: 'สีแดง',
    colorCode: '#DC2626',
    logoUrl: '',
    wins: 2,
    draws: 0,
    losses: 0,
    totalPoints: 6,
    createdBy: 'u1',
  },
  {
    id: 't2',
    competitionId: 'c-uni',
    name: 'ครุศาสตร์',
    colorCode: '#2563EB',
    logoUrl: '',
    wins: 1,
    draws: 0,
    losses: 0,
    totalPoints: 3,
    createdBy: 'u1',
  },
];

const matches: Match[] = [
  {
    id: 'm1',
    competitionId: 'c-school',
    competitionName: 'เฟื่องฟ้าเกมส์ 2569',
    categoryType: 'เฟื่องฟ้าเกมส์',
    sportId: 's1',
    sportName: 'ฟุตบอล',
    sportUnit: 'ประตู',
    scoreType: 'POINTS',
    roundName: 'รอบชิง',
    status: 'LIVE',
    refereeId: '',
    refereeName: '',
    matchDate: '2026-12-02',
    startTime: '14:00',
    endTime: '15:00',
    venue: 'สนาม 1',
    participants: [],
    createdBy: 'u1',
  },
  {
    id: 'm2',
    competitionId: 'c-uni',
    competitionName: 'กีฬามหาวิทยาลัย',
    categoryType: 'มหาลัยราชภัฏนครปฐม',
    sportId: 's2',
    sportName: 'วอลเลย์บอล',
    sportUnit: 'เซต',
    scoreType: 'SETS',
    roundName: 'รอบแบ่งกลุ่ม',
    status: 'UPCOMING',
    refereeId: '',
    refereeName: '',
    matchDate: '2026-12-11',
    startTime: '10:00',
    endTime: '11:30',
    venue: 'โรงยิม',
    participants: [],
    createdBy: 'u1',
  },
];

const awards: Award[] = [
  {
    id: 'a1',
    competitionId: 'c-school',
    competitionName: 'เฟื่องฟ้าเกมส์ 2569',
    sportId: 's1',
    sportName: 'ฟุตบอล',
    teamId: 't1',
    teamName: 'สีแดง',
    teamColor: '#DC2626',
    awardType: 'GOLD',
    awardName: 'ชนะเลิศฟุตบอล',
    createdBy: 'u1',
  },
  {
    id: 'a2',
    competitionId: 'c-uni',
    competitionName: 'กีฬามหาวิทยาลัย',
    sportId: 's2',
    sportName: 'วอลเลย์บอล',
    teamId: 't2',
    teamName: 'ครุศาสตร์',
    teamColor: '#2563EB',
    awardType: 'SILVER',
    awardName: 'รองชนะเลิศวอลเลย์บอล',
    createdBy: 'u1',
  },
];

test('normalizeSelectedCategory keeps valid preset and falls back to ALL', () => {
  assert.equal(normalizeSelectedCategory('เฟื่องฟ้าเกมส์'), 'เฟื่องฟ้าเกมส์');
  assert.equal(normalizeSelectedCategory('มหาลัยราชภัฏนครปฐม'), 'มหาลัยราชภัฏนครปฐม');
  assert.equal(normalizeSelectedCategory('unknown-category'), ALL_CATEGORIES);
  assert.equal(normalizeSelectedCategory(''), ALL_CATEGORIES);
});

test('formatScopeHeadingLabel displays clean Thai scope labels', () => {
  assert.equal(formatScopeHeadingLabel(ALL_CATEGORIES), 'ทุกระดับการแข่งขัน');
  assert.equal(formatScopeHeadingLabel('เฟื่องฟ้าเกมส์'), 'ภายในโรงเรียน (เฟื่องฟ้าเกมส์)');
  assert.equal(formatScopeHeadingLabel('มหาลัยราชภัฏนครปฐม'), 'ภายในมหาลัย (มรภ.นครปฐม)');
  assert.equal(formatScopeHeadingLabel('พ.จ.น.ก'), 'ระหว่างมหาลัย (พ.จ.น.ก. สัมพันธ์)');
});

test('filters strictly isolate records to the chosen category', () => {
  assert.deepEqual(
    filterCompetitionsByCategory(comps, 'เฟื่องฟ้าเกมส์').map((c) => c.id),
    ['c-school'],
  );
  assert.deepEqual(
    filterMatchesByCategory(matches, 'เฟื่องฟ้าเกมส์').map((m) => m.id),
    ['m1'],
  );
  assert.deepEqual(
    filterTeamsByCategory(teams, comps, 'เฟื่องฟ้าเกมส์').map((t) => t.id),
    ['t1'],
  );
  assert.deepEqual(
    filterAwardsByCategory(awards, comps, 'มหาลัยราชภัฏนครปฐม').map((a) => a.id),
    ['a2'],
  );
});

test('ALL_CATEGORIES returns full datasets', () => {
  assert.equal(filterCompetitionsByCategory(comps, ALL_CATEGORIES).length, 2);
  assert.equal(filterMatchesByCategory(matches, ALL_CATEGORIES).length, 2);
  assert.equal(filterTeamsByCategory(teams, comps, ALL_CATEGORIES).length, 2);
  assert.equal(filterAwardsByCategory(awards, comps, ALL_CATEGORIES).length, 2);
});
