import test from 'node:test';
import assert from 'node:assert/strict';
import {
  athleteMatchesTeam,
  getCleanCompetitionTitle,
  getCleanTeamLevelLabel,
  getUnassignedMatchingAthletes,
} from './teamFilter.ts';
import type { Athlete, Team, TeamAthlete } from '../types.ts';

function makeTeam(id: string, name: string, colorCode = '#1D4ED8'): Team {
  return {
    id,
    competitionId: 'comp_1',
    name,
    colorCode,
    logoUrl: '',
    wins: 0,
    draws: 0,
    losses: 0,
    totalPoints: 0,
    createdBy: 'u1',
  };
}

function makeAthlete(id: string, fullName: string, department: string): Athlete {
  return {
    id,
    studentId: `S-${id}`,
    fullName,
    gender: 'MALE',
    department,
    createdBy: 'u1',
  };
}

function makeRosterEntry(teamId: string, athleteId: string, athleteName: string): TeamAthlete {
  return {
    id: `${teamId}_${athleteId}`,
    teamId,
    athleteId,
    athleteName,
    jerseyNumber: '10',
    position: 'กองหน้า',
    createdBy: 'u1',
  };
}

test('strict faculty matching separates university faculties accurately', () => {
  const edu = makeTeam('team_edu', 'ครุศาสตร์');
  const sci = makeTeam('team_sci', 'วิทยาศาสตร์ฯ');
  const hum = makeTeam('team_hum', 'มนุษยศาสตร์ฯ');
  const mgmt = makeTeam('team_mgmt', 'วิทยาการจัดการ');
  const nurs = makeTeam('team_nurs', 'พยาบาลศาสตร์');

  const aEdu = makeAthlete('1', 'ณัฐวดี', 'ครุ · พลศึกษา');
  const aSci = makeAthlete('2', 'ธนกฤต', 'วท. · วิศวกรรมซอฟต์แวร์');
  const aHum = makeAthlete('3', 'สุภาวดี', 'มส. · ภาษาไทย');
  const aMgmt = makeAthlete('4', 'จิรภัทร', 'วจก. · การตลาด');
  const aNurs = makeAthlete('5', 'ศศิวิมล', 'พย. · พยาบาลศาสตร์');

  assert.equal(athleteMatchesTeam(aEdu, edu), true);
  assert.equal(athleteMatchesTeam(aEdu, sci), false);
  assert.equal(athleteMatchesTeam(aEdu, hum), false);

  assert.equal(athleteMatchesTeam(aSci, sci), true);
  assert.equal(athleteMatchesTeam(aSci, edu), false);

  assert.equal(athleteMatchesTeam(aHum, hum), true);
  assert.equal(athleteMatchesTeam(aHum, nurs), false);

  assert.equal(athleteMatchesTeam(aMgmt, mgmt), true);
  assert.equal(athleteMatchesTeam(aMgmt, edu), false);

  assert.equal(athleteMatchesTeam(aNurs, nurs), true);
  assert.equal(athleteMatchesTeam(aNurs, sci), false);
});

test('strict matching works for school color houses and inter-university teams', () => {
  const red = makeTeam('team_red', 'สีแดงทับทิม (เฟื่องฟ้า)', '#DC2626');
  const pink = makeTeam('team_pink', 'สีชมพูบานเย็น (เฟื่องฟ้า)', '#EC4899');
  const npru = makeTeam('team_pjng_a', 'มรภ.นครปฐม', '#991B1B');
  const kru = makeTeam('team_pjng_c', 'มรภ.กาญจนบุรี', '#9D174D');

  const aRed = makeAthlete('r1', 'ภูริภัทร', 'สีแดงทับทิม · เฟื่องฟ้า');
  const aPink = makeAthlete('p1', 'กนกวรรณ', 'สีชมพูบานเย็น · เฟื่องฟ้า');
  const aNpru = makeAthlete('n1', 'ศุภกร', 'มรภ.นครปฐม (NPRU)');
  const aKru = makeAthlete('k1', 'แพรวา', 'มรภ.กาญจนบุรี (KRU)');

  assert.equal(athleteMatchesTeam(aRed, red), true);
  assert.equal(athleteMatchesTeam(aRed, pink), false);
  assert.equal(athleteMatchesTeam(aPink, pink), true);
  assert.equal(athleteMatchesTeam(aNpru, npru), true);
  assert.equal(athleteMatchesTeam(aNpru, kru), false);
  assert.equal(athleteMatchesTeam(aKru, kru), true);
  assert.equal(athleteMatchesTeam(aKru, npru), false);
});

test('custom faculty names match cleanly without cross-leakage', () => {
  const law = makeTeam('team_law', 'คณะนิติศาสตร์');
  const aLaw1 = makeAthlete('l1', 'สมชาย', 'นิติศาสตร์');
  const aLaw2 = makeAthlete('l2', 'สมหญิง', 'คณะนิติศาสตร์ · ปี 2');
  const aSci = makeAthlete('s1', 'มานะ', 'วิทยาศาสตร์ฯ');

  assert.equal(athleteMatchesTeam(aLaw1, law), true);
  assert.equal(athleteMatchesTeam(aLaw2, law), true);
  assert.equal(athleteMatchesTeam(aSci, law), false);
});

test('getUnassignedMatchingAthletes excludes already-assigned members and other faculties', () => {
  const edu = makeTeam('team_edu', 'ครุศาสตร์');
  const athletes = [
    makeAthlete('a1', 'คนในทีมแล้ว', 'ครุ · พลศึกษา'),
    makeAthlete('a2', 'ครุยังไม่เข้าทีม', 'ครุ · วิทยาศาสตร์การกีฬา'),
    makeAthlete('a3', 'วิทย์ไม่เกี่ยว', 'วท. · วิทยาการคอมพิวเตอร์'),
    makeAthlete('a4', 'ไม่มีคณะ', ''),
  ];
  const roster = [makeRosterEntry('team_edu', 'a1', 'คนในทีมแล้ว')];

  const unassigned = getUnassignedMatchingAthletes(athletes, edu, roster);
  assert.deepEqual(
    unassigned.map((a) => a.id),
    ['a2'],
  );
});

test('clean team level labels strip มรภ.นครปฐม and มรน. headings', () => {
  assert.equal(getCleanTeamLevelLabel('มหาลัยราชภัฏนครปฐม'), 'ภายในมหาลัย');
  assert.equal(getCleanTeamLevelLabel('เฟื่องฟ้าเกมส์'), 'เฟื่องฟ้าเกมส์');
  assert.equal(getCleanTeamLevelLabel('พ.จ.น.ก'), 'พ.จ.น.ก. สัมพันธ์');
  assert.equal(getCleanCompetitionTitle('กีฬามหาลัยราชภัฏนครปฐม 2569', 'มหาลัยราชภัฏนครปฐม'), 'ภายในมหาลัย');
  assert.equal(getCleanCompetitionTitle('มรน.เกมส์ 2569', 'ทั่วไป'), 'เกมส์ 2569');
});
