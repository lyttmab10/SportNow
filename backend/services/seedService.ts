import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CATEGORY_COVER_IMAGES,
  type AwardType,
  type Gender,
  type MatchParticipant,
  type MatchResult,
  type MatchStatus,
  type ScoreType,
  type SetScore,
  type UserRole,
} from '../../frontend/types.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import {
  cleanSafeUrl,
  cleanText,
  FIELD_LIMITS,
  formatTodayIso,
} from '../../frontend/lib/validation.ts';

// =========================================================
// Explicit Realistic Sample Data Seeding / Upgrading (Admin action only)
// Populates all modules: roles, competitions, sports, teams,
// athletes, teamAthletes, matches, schedules, matchTeams,
// scores (audit logs), and awards with mathematically consistent
// standings across มหาลัยราชภัฏนครปฐม / เฟื่องฟ้าเกมส์ / พ.จ.น.ก.
// =========================================================
function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export async function seedInitialSportsData(adminUid: string, adminName: string): Promise<boolean> {
  const safeAdminName = cleanText(adminName || 'ผู้ดูแลระบบ', FIELD_LIMITS.fullName);
  const today = formatTodayIso();
  const yesterday = addDaysIso(today, -1);
  const tomorrow = addDaysIso(today, 1);

  try {
    const upsertDoc = async (
      colName: string,
      docId: string,
      createPayload: Record<string, unknown>,
      updatePayload: Record<string, unknown>,
    ) => {
      const ref = doc(db, colName, docId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, updatePayload);
      } else {
        await setDoc(ref, createPayload);
      }
    };

    // 1. Roles (strictly 3 roles: ผู้ดูคะแนน, ผู้นับคะแนน, แอดมิน)
    const roles: { id: UserRole; labelTh: string; description: string }[] = [
      { id: 'ADMIN', labelTh: 'แอดมิน', description: 'จัดการระบบทั้งหมด ข้อมูลการแข่งขัน ตารางแข่ง และสิทธิ์ผู้ใช้' },
      { id: 'REFEREE', labelTh: 'ผู้นับคะแนน', description: 'จดและอัปเดตคะแนนการแข่งขันแบบเรียลไทม์ (แก้ไขข้อมูลรายการไม่ได้)' },
      { id: 'VIEWER', labelTh: 'ผู้ดูคะแนน', description: 'ติดตามคะแนนสด ตารางแข่ง คะแนนรวม และผลรางวัล' },
    ];
    for (const r of roles) {
      await upsertDoc(
        'roles',
        r.id,
        { name: r.id, labelTh: r.labelTh, description: r.description },
        { labelTh: r.labelTh, description: r.description },
      );
    }
    try {
      await deleteDoc(doc(db, 'roles', 'ORGANIZER'));
    } catch {
      // Ignore if legacy role document does not exist
    }

    // 2. Competitions (ประเภทการแข่ง)
    const competitions = [
      {
        id: 'comp_nrpu_2569',
        name: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        description:
          'การแข่งขันกีฬาระหว่าง 5 คณะ (ครุ · วท. · มส. · วจก. · พย.) มหาวิทยาลัยราชภัฏนครปฐม ประจำปีการศึกษา 2569',
        coverImage: CATEGORY_COVER_IMAGES['มหาลัยราชภัฏนครปฐม'],
      },
      {
        id: 'comp_color_2569',
        name: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        description:
          'กีฬาสีภายใน 6 คณะสี (แดงทับทิม · ชมพูบานเย็น · ขาวพิสุทธิ์ · ฟ้าไพลิน · เหลืองบุษราคัม · เขียวมรกต)',
        coverImage: CATEGORY_COVER_IMAGES['เฟื่องฟ้าเกมส์'],
      },
      {
        id: 'comp_pjng_2569',
        name: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        description:
          'การแข่งขันประจำปีกลุ่มมหาวิทยาลัยราชภัฏภาคตะวันตก 4 แห่ง (NPRU · KRU · MCRU · PBRU)',
        coverImage: CATEGORY_COVER_IMAGES['พ.จ.น.ก'],
      },
    ];
    for (const c of competitions) {
      await upsertDoc(
        'competitions',
        c.id,
        {
          name: c.name,
          categoryType: c.categoryType,
          description: c.description,
          startDate: yesterday,
          endDate: tomorrow,
          isActive: true,
          coverImage: c.coverImage,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        {
          name: c.name,
          categoryType: c.categoryType,
          description: c.description,
          startDate: yesterday,
          endDate: tomorrow,
          isActive: true,
          coverImage: c.coverImage,
          updatedAt: serverTimestamp(),
        },
      );
    }

    // 3. Sports (ชนิดกีฬา)
    const sports: { id: string; name: string; scoreType: ScoreType; teamSize: number; unit: string }[] = [
      { id: 'sport_football', name: 'ฟุตบอล', scoreType: 'POINTS', teamSize: 11, unit: 'ประตู' },
      { id: 'sport_futsal', name: 'ฟุตซอล', scoreType: 'POINTS', teamSize: 5, unit: 'ประตู' },
      { id: 'sport_basketball', name: 'บาสเกตบอล', scoreType: 'POINTS', teamSize: 5, unit: 'แต้ม' },
      { id: 'sport_badminton', name: 'แบดมินตัน', scoreType: 'SETS', teamSize: 2, unit: 'เซ็ต' },
      { id: 'sport_volleyball', name: 'วอลเลย์บอล', scoreType: 'SETS', teamSize: 6, unit: 'เซ็ต' },
      { id: 'sport_takraw', name: 'เซปักตะกร้อ', scoreType: 'SETS', teamSize: 3, unit: 'เซ็ต' },
      { id: 'sport_athletics', name: 'วิ่งผลัด 4x100 ม.', scoreType: 'TIME', teamSize: 4, unit: 'วินาที' },
    ];
    for (const s of sports) {
      await upsertDoc(
        'sports',
        s.id,
        {
          name: s.name,
          scoreType: s.scoreType,
          teamSize: s.teamSize,
          unit: s.unit,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        },
        {
          name: s.name,
          scoreType: s.scoreType,
          teamSize: s.teamSize,
          unit: s.unit,
        },
      );
    }

    // 4. Matches + Schedules + MatchTeams (defined before teams so standings are 100% mathematically consistent)
    const seedMatches: {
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
      refereeName: string;
      matchDate: string;
      startTime: string;
      endTime: string;
      venue: string;
      currentPeriod?: number;
      setScores?: SetScore[];
      participants: MatchParticipant[];
    }[] = [
      // --- LIVE MATCHES (3 pairs — 1 per level) ---
      {
        id: 'match_live_1',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_football',
        sportName: 'ฟุตบอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'LIVE',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: today,
        startTime: '14:00',
        endTime: '15:30',
        venue: 'สนามฟุตบอลกลาง 1',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', colorCode: '#DC2626', score: 2, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', colorCode: '#2563EB', score: 1, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_live_2',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_basketball',
        sportName: 'บาสเกตบอล',
        sportUnit: 'แต้ม',
        scoreType: 'POINTS',
        roundName: 'รอบรองชนะเลิศ',
        status: 'LIVE',
        refereeName: 'ผศ.วีระพงศ์ ชัยมงคล',
        matchDate: today,
        startTime: '14:30',
        endTime: '15:45',
        venue: 'โรงยิมเนเซียม A',
        currentPeriod: 3,
        participants: [
          { teamId: 'team_edu', teamName: 'ครุศาสตร์', colorCode: '#1D4ED8', score: 54, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_sci', teamName: 'วิทยาศาสตร์ฯ', colorCode: '#B45309', score: 52, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_live_3',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_takraw',
        sportName: 'เซปักตะกร้อ',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบพบกันหมด',
        status: 'LIVE',
        refereeName: 'อ.ศุภชัย กล้าหาญ',
        matchDate: today,
        startTime: '15:00',
        endTime: '16:00',
        venue: 'สนามตะกร้อ อาคาร 100 ปี',
        currentPeriod: 3,
        setScores: [
          { setNumber: 1, homeScore: 15, awayScore: 12, winnerTeamId: 'team_pjng_a' },
          { setNumber: 2, homeScore: 13, awayScore: 15, winnerTeamId: 'team_pjng_b' },
          { setNumber: 3, homeScore: 11, awayScore: 10, winnerTeamId: '' },
        ],
        participants: [
          { teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', colorCode: '#991B1B', score: 1, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_pjng_b', teamName: 'มรภ.เพชรบุรี', colorCode: '#9A3412', score: 1, result: 'PENDING', pointsEarned: 0 },
        ],
      },

      // --- UPCOMING MATCHES (Today later & Tomorrow) ---
      {
        id: 'match_up_1',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'UPCOMING',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: today,
        startTime: '16:00',
        endTime: '17:00',
        venue: 'สนามแบดมินตัน อาคารกีฬา',
        currentPeriod: 1,
        setScores: [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }],
        participants: [
          { teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', colorCode: '#991B1B', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_pjng_c', teamName: 'มรภ.กาญจนบุรี', colorCode: '#9D174D', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_2',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_futsal',
        sportName: 'ฟุตซอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบแบ่งกลุ่ม B',
        status: 'UPCOMING',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: today,
        startTime: '17:00',
        endTime: '17:50',
        venue: 'สนามฟุตซอลกลาง',
        currentPeriod: 1,
        participants: [
          { teamId: 'team_mgmt', teamName: 'วิทยาการจัดการ', colorCode: '#15803D', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_hum', teamName: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_3',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_volleyball',
        sportName: 'วอลเลย์บอล',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงอันดับ 3',
        status: 'UPCOMING',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: today,
        startTime: '17:45',
        endTime: '19:00',
        venue: 'โรงยิมเนเซียม B',
        currentPeriod: 1,
        setScores: [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }],
        participants: [
          { teamId: 'team_white', teamName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)', colorCode: '#FFFFFF', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_yellow', teamName: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)', colorCode: '#EAB308', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_4',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_futsal',
        sportName: 'ฟุตซอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'UPCOMING',
        refereeName: 'อ.ศุภชัย กล้าหาญ',
        matchDate: tomorrow,
        startTime: '09:30',
        endTime: '10:30',
        venue: 'สนามฟุตซอลกลาง',
        currentPeriod: 1,
        participants: [
          { teamId: 'team_pink', teamName: 'สีชมพูบานเย็น (เฟื่องฟ้า)', colorCode: '#EC4899', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_green', teamName: 'สีเขียวมรกต (เฟื่องฟ้า)', colorCode: '#16A34A', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_5',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_volleyball',
        sportName: 'วอลเลย์บอล',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบแบ่งกลุ่ม A',
        status: 'UPCOMING',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: tomorrow,
        startTime: '10:30',
        endTime: '11:45',
        venue: 'โรงยิมเนเซียม B',
        currentPeriod: 1,
        setScores: [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }],
        participants: [
          { teamId: 'team_nurs', teamName: 'พยาบาลศาสตร์', colorCode: '#7E22CE', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_edu', teamName: 'ครุศาสตร์', colorCode: '#1D4ED8', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_6',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_takraw',
        sportName: 'เซปักตะกร้อ',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'UPCOMING',
        refereeName: 'อ.ศุภชัย กล้าหาญ',
        matchDate: tomorrow,
        startTime: '13:30',
        endTime: '14:45',
        venue: 'สนามตะกร้อ อาคาร 100 ปี',
        currentPeriod: 1,
        setScores: [{ setNumber: 1, homeScore: 0, awayScore: 0, winnerTeamId: '' }],
        participants: [
          { teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', colorCode: '#991B1B', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_pjng_d', teamName: 'มรภ.หมู่บ้านจอมบึง', colorCode: '#6E2C3B', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_up_7',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_basketball',
        sportName: 'บาสเกตบอล',
        sportUnit: 'แต้ม',
        scoreType: 'POINTS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'UPCOMING',
        refereeName: 'ผศ.วีระพงศ์ ชัยมงคล',
        matchDate: tomorrow,
        startTime: '15:00',
        endTime: '16:15',
        venue: 'โรงยิมเนเซียม A',
        currentPeriod: 1,
        participants: [
          { teamId: 'team_sci', teamName: 'วิทยาศาสตร์ฯ', colorCode: '#B45309', score: 0, result: 'PENDING', pointsEarned: 0 },
          { teamId: 'team_mgmt', teamName: 'วิทยาการจัดการ', colorCode: '#15803D', score: 0, result: 'PENDING', pointsEarned: 0 },
        ],
      },

      // --- FINISHED MATCHES (Yesterday & Today Morning) ---
      // เฟื่องฟ้าเกมส์ (6 คณะสีครบทุกสี)
      {
        id: 'match_fin_1',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_volleyball',
        sportName: 'วอลเลย์บอล',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบแบ่งกลุ่ม A',
        status: 'FINISHED',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: yesterday,
        startTime: '10:30',
        endTime: '12:00',
        venue: 'โรงยิมเนเซียม B',
        currentPeriod: 3,
        setScores: [
          { setNumber: 1, homeScore: 25, awayScore: 23, winnerTeamId: 'team_white' },
          { setNumber: 2, homeScore: 22, awayScore: 25, winnerTeamId: 'team_green' },
          { setNumber: 3, homeScore: 15, awayScore: 13, winnerTeamId: 'team_white' },
        ],
        participants: [
          { teamId: 'team_white', teamName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)', colorCode: '#FFFFFF', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_green', teamName: 'สีเขียวมรกต (เฟื่องฟ้า)', colorCode: '#16A34A', score: 1, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_2',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        sportUnit: 'วินาที',
        scoreType: 'TIME',
        roundName: 'รอบชิงชนะเลิศ (6 คณะสี)',
        status: 'FINISHED',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: today,
        startTime: '09:00',
        endTime: '09:30',
        venue: 'ลู่วิ่งสนามกีฬากลาง',
        participants: [
          { teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', colorCode: '#DC2626', score: 42, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', colorCode: '#2563EB', score: 43, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_pink', teamName: 'สีชมพูบานเย็น (เฟื่องฟ้า)', colorCode: '#EC4899', score: 44, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_green', teamName: 'สีเขียวมรกต (เฟื่องฟ้า)', colorCode: '#16A34A', score: 45, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_yellow', teamName: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)', colorCode: '#EAB308', score: 46, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_white', teamName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)', colorCode: '#FFFFFF', score: 47, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_3',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_futsal',
        sportName: 'ฟุตซอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบรองชนะเลิศ',
        status: 'FINISHED',
        refereeName: 'อ.ศุภชัย กล้าหาญ',
        matchDate: yesterday,
        startTime: '13:30',
        endTime: '14:25',
        venue: 'สนามฟุตซอลกลาง',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', colorCode: '#DC2626', score: 4, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_yellow', teamName: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)', colorCode: '#EAB308', score: 2, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_4',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงชนะเลิศ คู่ผสม',
        status: 'FINISHED',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: yesterday,
        startTime: '15:00',
        endTime: '16:00',
        venue: 'สนามแบดมินตัน อาคารกีฬา',
        currentPeriod: 2,
        setScores: [
          { setNumber: 1, homeScore: 21, awayScore: 17, winnerTeamId: 'team_pink' },
          { setNumber: 2, homeScore: 21, awayScore: 14, winnerTeamId: 'team_pink' },
        ],
        participants: [
          { teamId: 'team_pink', teamName: 'สีชมพูบานเย็น (เฟื่องฟ้า)', colorCode: '#EC4899', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', colorCode: '#2563EB', score: 0, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_5',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_football',
        sportName: 'ฟุตบอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบจัดอันดับ',
        status: 'FINISHED',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: today,
        startTime: '10:30',
        endTime: '12:00',
        venue: 'สนามฟุตบอลกลาง 1',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_green', teamName: 'สีเขียวมรกต (เฟื่องฟ้า)', colorCode: '#16A34A', score: 2, result: 'DRAW', pointsEarned: 1 },
          { teamId: 'team_yellow', teamName: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)', colorCode: '#EAB308', score: 2, result: 'DRAW', pointsEarned: 1 },
        ],
      },
      {
        id: 'match_fin_6',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        categoryType: 'เฟื่องฟ้าเกมส์',
        sportId: 'sport_takraw',
        sportName: 'เซปักตะกร้อ',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงชนะเลิศ',
        status: 'FINISHED',
        refereeName: 'อ.ศุภชัย กล้าหาญ',
        matchDate: yesterday,
        startTime: '16:30',
        endTime: '17:30',
        venue: 'สนามตะกร้อ อาคาร 100 ปี',
        currentPeriod: 3,
        setScores: [
          { setNumber: 1, homeScore: 15, awayScore: 13, winnerTeamId: 'team_blue' },
          { setNumber: 2, homeScore: 11, awayScore: 15, winnerTeamId: 'team_red' },
          { setNumber: 3, homeScore: 15, awayScore: 12, winnerTeamId: 'team_blue' },
        ],
        participants: [
          { teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', colorCode: '#2563EB', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', colorCode: '#DC2626', score: 1, result: 'LOSE', pointsEarned: 0 },
        ],
      },

      // กีฬามหาลัยราชภัฏนครปฐม (5 คณะครบทุกคณะ)
      {
        id: 'match_fin_7',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_futsal',
        sportName: 'ฟุตซอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบแบ่งกลุ่ม A',
        status: 'FINISHED',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: yesterday,
        startTime: '14:00',
        endTime: '14:50',
        venue: 'สนามฟุตซอลกลาง',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_sci', teamName: 'วิทยาศาสตร์ฯ', colorCode: '#B45309', score: 4, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_hum', teamName: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D', score: 2, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_8',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_football',
        sportName: 'ฟุตบอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบแบ่งกลุ่ม B',
        status: 'FINISHED',
        refereeName: 'ผศ.วีระพงศ์ ชัยมงคล',
        matchDate: yesterday,
        startTime: '16:00',
        endTime: '17:30',
        venue: 'สนามฟุตบอลกลาง 1',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_edu', teamName: 'ครุศาสตร์', colorCode: '#1D4ED8', score: 1, result: 'DRAW', pointsEarned: 1 },
          { teamId: 'team_hum', teamName: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D', score: 1, result: 'DRAW', pointsEarned: 1 },
        ],
      },
      {
        id: 'match_fin_9',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_volleyball',
        sportName: 'วอลเลย์บอล',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบรองชนะเลิศ',
        status: 'FINISHED',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: today,
        startTime: '10:00',
        endTime: '11:30',
        venue: 'โรงยิมเนเซียม B',
        currentPeriod: 3,
        setScores: [
          { setNumber: 1, homeScore: 25, awayScore: 21, winnerTeamId: 'team_mgmt' },
          { setNumber: 2, homeScore: 22, awayScore: 25, winnerTeamId: 'team_edu' },
          { setNumber: 3, homeScore: 15, awayScore: 12, winnerTeamId: 'team_mgmt' },
        ],
        participants: [
          { teamId: 'team_mgmt', teamName: 'วิทยาการจัดการ', colorCode: '#15803D', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_edu', teamName: 'ครุศาสตร์', colorCode: '#1D4ED8', score: 1, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_13',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบชิงชนะเลิศ หญิงคู่',
        status: 'FINISHED',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: yesterday,
        startTime: '11:00',
        endTime: '12:00',
        venue: 'สนามแบดมินตัน อาคารกีฬา',
        currentPeriod: 2,
        setScores: [
          { setNumber: 1, homeScore: 21, awayScore: 15, winnerTeamId: 'team_nurs' },
          { setNumber: 2, homeScore: 21, awayScore: 18, winnerTeamId: 'team_nurs' },
        ],
        participants: [
          { teamId: 'team_nurs', teamName: 'พยาบาลศาสตร์', colorCode: '#7E22CE', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_hum', teamName: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D', score: 0, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_14',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        categoryType: 'มหาลัยราชภัฏนครปฐม',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        sportUnit: 'วินาที',
        scoreType: 'TIME',
        roundName: 'รอบชิงชนะเลิศ (5 คณะ)',
        status: 'FINISHED',
        refereeName: 'ผศ.วีระพงศ์ ชัยมงคล',
        matchDate: today,
        startTime: '08:15',
        endTime: '08:45',
        venue: 'ลู่วิ่งสนามกีฬากลาง',
        participants: [
          { teamId: 'team_edu', teamName: 'ครุศาสตร์', colorCode: '#1D4ED8', score: 42, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_sci', teamName: 'วิทยาศาสตร์ฯ', colorCode: '#B45309', score: 43, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_mgmt', teamName: 'วิทยาการจัดการ', colorCode: '#15803D', score: 44, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_nurs', teamName: 'พยาบาลศาสตร์', colorCode: '#7E22CE', score: 45, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_hum', teamName: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D', score: 46, result: 'LOSE', pointsEarned: 0 },
        ],
      },

      // พ.จ.น.ก. สัมพันธ์ (4 สถาบันครบทุกแห่ง)
      {
        id: 'match_fin_10',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        sportUnit: 'เซ็ต',
        scoreType: 'SETS',
        roundName: 'รอบรองชนะเลิศ',
        status: 'FINISHED',
        refereeName: 'อ.พิมพ์ชนก ใจดี',
        matchDate: yesterday,
        startTime: '15:00',
        endTime: '16:15',
        venue: 'สนามแบดมินตัน อาคารกีฬา',
        currentPeriod: 3,
        setScores: [
          { setNumber: 1, homeScore: 21, awayScore: 18, winnerTeamId: 'team_pjng_c' },
          { setNumber: 2, homeScore: 19, awayScore: 21, winnerTeamId: 'team_pjng_b' },
          { setNumber: 3, homeScore: 21, awayScore: 17, winnerTeamId: 'team_pjng_c' },
        ],
        participants: [
          { teamId: 'team_pjng_c', teamName: 'มรภ.กาญจนบุรี', colorCode: '#9D174D', score: 2, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_pjng_b', teamName: 'มรภ.เพชรบุรี', colorCode: '#9A3412', score: 1, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_11',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_football',
        sportName: 'ฟุตบอล',
        sportUnit: 'ประตู',
        scoreType: 'POINTS',
        roundName: 'รอบแรก',
        status: 'FINISHED',
        refereeName: 'อ.สมชาย รักกีฬา',
        matchDate: today,
        startTime: '09:30',
        endTime: '11:00',
        venue: 'สนามฟุตบอลกลาง 2',
        currentPeriod: 2,
        participants: [
          { teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', colorCode: '#991B1B', score: 3, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_pjng_d', teamName: 'มรภ.หมู่บ้านจอมบึง', colorCode: '#6E2C3B', score: 1, result: 'LOSE', pointsEarned: 0 },
        ],
      },
      {
        id: 'match_fin_12',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        categoryType: 'พ.จ.น.ก',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        sportUnit: 'วินาที',
        scoreType: 'TIME',
        roundName: 'รอบชิงชนะเลิศ (4 สถาบัน)',
        status: 'FINISHED',
        refereeName: 'ผศ.วีระพงศ์ ชัยมงคล',
        matchDate: today,
        startTime: '11:00',
        endTime: '11:30',
        venue: 'ลู่วิ่งสนามกีฬากลาง',
        participants: [
          { teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', colorCode: '#991B1B', score: 41, result: 'WIN', pointsEarned: 3 },
          { teamId: 'team_pjng_c', teamName: 'มรภ.กาญจนบุรี', colorCode: '#9D174D', score: 42, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_pjng_b', teamName: 'มรภ.เพชรบุรี', colorCode: '#9A3412', score: 43, result: 'LOSE', pointsEarned: 0 },
          { teamId: 'team_pjng_d', teamName: 'มรภ.หมู่บ้านจอมบึง', colorCode: '#6E2C3B', score: 44, result: 'LOSE', pointsEarned: 0 },
        ],
      },
    ];

    // Tally wins/draws/losses/totalPoints directly from FINISHED matches
    const standingsMap = new Map<string, { wins: number; draws: number; losses: number; totalPoints: number }>();
    for (const m of seedMatches) {
      if (m.status !== 'FINISHED') continue;
      for (const p of m.participants) {
        const s = standingsMap.get(p.teamId) || { wins: 0, draws: 0, losses: 0, totalPoints: 0 };
        if (p.result === 'WIN') s.wins += 1;
        else if (p.result === 'DRAW') s.draws += 1;
        else if (p.result === 'LOSE') s.losses += 1;
        s.totalPoints += p.pointsEarned;
        standingsMap.set(p.teamId, s);
      }
    }

    // 5. Teams (15 official teams: 6 school color-houses + 5 faculties + 4 Rajabhat universities)
    const teams = [
      // ภายในโรงเรียน (เฟื่องฟ้าเกมส์) — 6 คณะสี
      { id: 'team_red', competitionId: 'comp_color_2569', name: 'สีแดงทับทิม (เฟื่องฟ้า)', colorCode: '#DC2626' },
      { id: 'team_pink', competitionId: 'comp_color_2569', name: 'สีชมพูบานเย็น (เฟื่องฟ้า)', colorCode: '#EC4899' },
      { id: 'team_white', competitionId: 'comp_color_2569', name: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)', colorCode: '#FFFFFF' },
      { id: 'team_blue', competitionId: 'comp_color_2569', name: 'สีฟ้าไพลิน (เฟื่องฟ้า)', colorCode: '#2563EB' },
      { id: 'team_yellow', competitionId: 'comp_color_2569', name: 'สีเหลืองบุษราคัม (เฟื่องฟ้า)', colorCode: '#EAB308' },
      { id: 'team_green', competitionId: 'comp_color_2569', name: 'สีเขียวมรกต (เฟื่องฟ้า)', colorCode: '#16A34A' },
      // ภายในมหาลัย — 5 คณะ
      { id: 'team_edu', competitionId: 'comp_nrpu_2569', name: 'ครุศาสตร์', colorCode: '#1D4ED8' },
      { id: 'team_sci', competitionId: 'comp_nrpu_2569', name: 'วิทยาศาสตร์ฯ', colorCode: '#B45309' },
      { id: 'team_hum', competitionId: 'comp_nrpu_2569', name: 'มนุษยศาสตร์ฯ', colorCode: '#BE185D' },
      { id: 'team_mgmt', competitionId: 'comp_nrpu_2569', name: 'วิทยาการจัดการ', colorCode: '#15803D' },
      { id: 'team_nurs', competitionId: 'comp_nrpu_2569', name: 'พยาบาลศาสตร์', colorCode: '#7E22CE' },
      // ระหว่างมหาลัย (พ.จ.น.ก.) — 4 สถาบัน
      { id: 'team_pjng_a', competitionId: 'comp_pjng_2569', name: 'มรภ.นครปฐม', colorCode: '#991B1B' },
      { id: 'team_pjng_c', competitionId: 'comp_pjng_2569', name: 'มรภ.กาญจนบุรี', colorCode: '#9D174D' },
      { id: 'team_pjng_d', competitionId: 'comp_pjng_2569', name: 'มรภ.หมู่บ้านจอมบึง', colorCode: '#6E2C3B' },
      { id: 'team_pjng_b', competitionId: 'comp_pjng_2569', name: 'มรภ.เพชรบุรี', colorCode: '#9A3412' },
    ];
    for (const t of teams) {
      const stat = standingsMap.get(t.id) || { wins: 0, draws: 0, losses: 0, totalPoints: 0 };
      await upsertDoc(
        'teams',
        t.id,
        {
          competitionId: t.competitionId,
          name: t.name,
          colorCode: t.colorCode,
          logoUrl: '',
          wins: stat.wins,
          draws: stat.draws,
          losses: stat.losses,
          totalPoints: stat.totalPoints,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        {
          name: t.name,
          colorCode: t.colorCode,
          wins: stat.wins,
          draws: stat.draws,
          losses: stat.losses,
          totalPoints: stat.totalPoints,
          updatedAt: serverTimestamp(),
        },
      );
    }

    // 6. Athletes (30 athletes, strictly separated: 2 per team)
    const sampleAthletes: { id: string; studentId: string; fullName: string; gender: Gender; department: string }[] = [
      // ภายในมหาลัย — 5 คณะ (10 คน)
      { id: 'ath_01', studentId: '674259001', fullName: 'นายธนกฤต วงศ์สวัสดิ์', gender: 'MALE', department: 'วท. · วิศวกรรมซอฟต์แวร์' },
      { id: 'ath_02', studentId: '674259002', fullName: 'นายกิตติพงศ์ พันธุ์ดี', gender: 'MALE', department: 'วท. · วิทยาการคอมพิวเตอร์' },
      { id: 'ath_03', studentId: '674259003', fullName: 'นางสาวณัฐวดี แสงทอง', gender: 'FEMALE', department: 'ครุ · พลศึกษา' },
      { id: 'ath_04', studentId: '674259004', fullName: 'นายอรรถพล เกียรติชัย', gender: 'MALE', department: 'ครุ · วิทยาศาสตร์การกีฬา' },
      { id: 'ath_05', studentId: '674259005', fullName: 'นางสาวพิมลวรรณ จันทร์แก้ว', gender: 'FEMALE', department: 'วจก. · การตลาด' },
      { id: 'ath_06', studentId: '674259006', fullName: 'นายจิรภัทร คำดี', gender: 'MALE', department: 'วจก. · การจัดการ' },
      { id: 'ath_07', studentId: '674259007', fullName: 'นางสาวสุภาวดี ทองคำ', gender: 'FEMALE', department: 'มส. · ภาษาไทย' },
      { id: 'ath_08', studentId: '674259008', fullName: 'นางสาวปาริฉัตร อ่อนน้อม', gender: 'FEMALE', department: 'มส. · ภาษาอังกฤษ' },
      { id: 'ath_25', studentId: '674259025', fullName: 'นางสาวศศิวิมล เจริญพร', gender: 'FEMALE', department: 'พย. · พยาบาลศาสตร์' },
      { id: 'ath_26', studentId: '674259026', fullName: 'นางสาวกานต์สินี ใจงาม', gender: 'FEMALE', department: 'พย. · พยาบาลศาสตร์' },
      // ภายในโรงเรียน — 6 คณะสี เฟื่องฟ้าเกมส์ (12 คน)
      { id: 'ath_09', studentId: 'FF-0101', fullName: 'นายภูริภัทร ศรีเมือง', gender: 'MALE', department: 'สีแดงทับทิม · เฟื่องฟ้า' },
      { id: 'ath_10', studentId: 'FF-0102', fullName: 'นายวรเมธ ทรัพย์สมบูรณ์', gender: 'MALE', department: 'สีแดงทับทิม · เฟื่องฟ้า' },
      { id: 'ath_11', studentId: 'FF-0201', fullName: 'นางสาวกนกวรรณ สายบัว', gender: 'FEMALE', department: 'สีชมพูบานเย็น · เฟื่องฟ้า' },
      { id: 'ath_12', studentId: 'FF-0202', fullName: 'นางสาวชลธิชา ปานทอง', gender: 'FEMALE', department: 'สีชมพูบานเย็น · เฟื่องฟ้า' },
      { id: 'ath_13', studentId: 'FF-0301', fullName: 'นายปภาวิน เจนจัด', gender: 'MALE', department: 'สีขาวพิสุทธิ์ · เฟื่องฟ้า' },
      { id: 'ath_14', studentId: 'FF-0302', fullName: 'นางสาวธนพร บุญมี', gender: 'FEMALE', department: 'สีขาวพิสุทธิ์ · เฟื่องฟ้า' },
      { id: 'ath_27', studentId: 'FF-0401', fullName: 'นายธีรภัทร พงษ์พิพัฒน์', gender: 'MALE', department: 'สีฟ้าไพลิน · เฟื่องฟ้า' },
      { id: 'ath_28', studentId: 'FF-0402', fullName: 'นายณัฐพงษ์ วัฒนากูล', gender: 'MALE', department: 'สีฟ้าไพลิน · เฟื่องฟ้า' },
      { id: 'ath_29', studentId: 'FF-0501', fullName: 'นายศุภวิชญ์ ธรรมรักษ์', gender: 'MALE', department: 'สีเหลืองบุษราคัม · เฟื่องฟ้า' },
      { id: 'ath_30', studentId: 'FF-0502', fullName: 'นางสาวภัทรวดี อินทร์แก้ว', gender: 'FEMALE', department: 'สีเหลืองบุษราคัม · เฟื่องฟ้า' },
      { id: 'ath_15', studentId: 'FF-0601', fullName: 'นายเตชินท์ นพคุณ', gender: 'MALE', department: 'สีเขียวมรกต · เฟื่องฟ้า' },
      { id: 'ath_16', studentId: 'FF-0602', fullName: 'นางสาวมินตรา สุขใจ', gender: 'FEMALE', department: 'สีเขียวมรกต · เฟื่องฟ้า' },
      // ระหว่างมหาลัย — พ.จ.น.ก. 4 สถาบัน (8 คน)
      { id: 'ath_17', studentId: 'NPRU-6701', fullName: 'นายศุภกร มั่นคง', gender: 'MALE', department: 'มรภ.นครปฐม (NPRU)' },
      { id: 'ath_18', studentId: 'NPRU-6702', fullName: 'นายณัฐพล รัตนโชติ', gender: 'MALE', department: 'มรภ.นครปฐม (NPRU)' },
      { id: 'ath_19', studentId: 'PBRU-6601', fullName: 'นายอนุวัฒน์ ชูเกียรติ', gender: 'MALE', department: 'มรภ.เพชรบุรี (PBRU)' },
      { id: 'ath_20', studentId: 'PBRU-6602', fullName: 'นายพีรพล เมืองทอง', gender: 'MALE', department: 'มรภ.เพชรบุรี (PBRU)' },
      { id: 'ath_21', studentId: 'KRU-6701', fullName: 'นางสาวแพรวา สวัสดี', gender: 'FEMALE', department: 'มรภ.กาญจนบุรี (KRU)' },
      { id: 'ath_22', studentId: 'KRU-6702', fullName: 'นายกฤษณะ บุญเรือง', gender: 'MALE', department: 'มรภ.กาญจนบุรี (KRU)' },
      { id: 'ath_23', studentId: 'MCRU-6601', fullName: 'นายรชต ไชยวัฒน์', gender: 'MALE', department: 'มรภ.หมู่บ้านจอมบึง (MCRU)' },
      { id: 'ath_24', studentId: 'MCRU-6702', fullName: 'นางสาวอริสรา แก้วใส', gender: 'FEMALE', department: 'มรภ.หมู่บ้านจอมบึง (MCRU)' },
    ];
    for (const a of sampleAthletes) {
      await upsertDoc(
        'athletes',
        a.id,
        {
          studentId: a.studentId,
          fullName: a.fullName,
          gender: a.gender,
          department: a.department,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        },
        {
          studentId: a.studentId,
          fullName: a.fullName,
          gender: a.gender,
          department: a.department,
        },
      );
    }

    // 7. TeamAthletes (30 strictly separated roster entries: 2 per team)
    const legacyCrossCategoryRosterIds = [
      'team_red_ath_01',
      'team_red_ath_02',
      'team_red_ath_11',
      'team_red_ath_13',
      'team_pink_ath_03',
      'team_pink_ath_05',
      'team_yellow_ath_13',
      'team_yellow_ath_14',
      'team_green_ath_23',
      'team_green_ath_24',
      'team_sci_ath_04',
      'team_sci_ath_06',
      'team_sci_ath_24',
      'team_edu_ath_07',
      'team_edu_ath_09',
      'team_mgmt_ath_10',
      'team_mgmt_ath_15',
      'team_hum_ath_12',
      'team_hum_ath_16',
      'team_pjng_a_ath_08',
      'team_pjng_a_ath_09',
      'team_pjng_a_ath_10',
      'team_pjng_b_ath_17',
      'team_pjng_b_ath_18',
      'team_pjng_c_ath_19',
      'team_pjng_c_ath_20',
      'team_pjng_d_ath_21',
      'team_pjng_d_ath_22',
    ];
    for (const oldId of legacyCrossCategoryRosterIds) {
      const oldRef = doc(db, 'teamAthletes', oldId);
      const oldSnap = await getDoc(oldRef);
      if (oldSnap.exists()) {
        await deleteDoc(oldRef);
      }
    }

    const sampleRosters = [
      // ภายในมหาลัย — 5 คณะ
      { teamId: 'team_sci', athleteId: 'ath_01', athleteName: 'นายธนกฤต วงศ์สวัสดิ์', jerseyNumber: '10', position: 'กองหน้า' },
      { teamId: 'team_sci', athleteId: 'ath_02', athleteName: 'นายกิตติพงศ์ พันธุ์ดี', jerseyNumber: '23', position: 'การ์ดจ่าย' },
      { teamId: 'team_edu', athleteId: 'ath_03', athleteName: 'นางสาวณัฐวดี แสงทอง', jerseyNumber: '1', position: 'กัปตันทีม' },
      { teamId: 'team_edu', athleteId: 'ath_04', athleteName: 'นายอรรถพล เกียรติชัย', jerseyNumber: '5', position: 'เซ็นเตอร์' },
      { teamId: 'team_mgmt', athleteId: 'ath_05', athleteName: 'นางสาวพิมลวรรณ จันทร์แก้ว', jerseyNumber: '12', position: 'ตัวเซ็ต' },
      { teamId: 'team_mgmt', athleteId: 'ath_06', athleteName: 'นายจิรภัทร คำดี', jerseyNumber: '19', position: 'กองกลาง' },
      { teamId: 'team_hum', athleteId: 'ath_07', athleteName: 'นางสาวสุภาวดี ทองคำ', jerseyNumber: '11', position: 'ตัวรับอิสระ' },
      { teamId: 'team_hum', athleteId: 'ath_08', athleteName: 'นางสาวปาริฉัตร อ่อนน้อม', jerseyNumber: '2', position: 'ปีกขวา' },
      { teamId: 'team_nurs', athleteId: 'ath_25', athleteName: 'นางสาวศศิวิมล เจริญพร', jerseyNumber: '6', position: 'หญิงคู่' },
      { teamId: 'team_nurs', athleteId: 'ath_26', athleteName: 'นางสาวกานต์สินี ใจงาม', jerseyNumber: '9', position: 'ไม้สุดท้าย' },
      // ภายในโรงเรียน — 6 คณะสี เฟื่องฟ้าเกมส์
      { teamId: 'team_red', athleteId: 'ath_09', athleteName: 'นายภูริภัทร ศรีเมือง', jerseyNumber: '7', position: 'กองกลาง' },
      { teamId: 'team_red', athleteId: 'ath_10', athleteName: 'นายวรเมธ ทรัพย์สมบูรณ์', jerseyNumber: '1', position: 'ผู้รักษาประตู' },
      { teamId: 'team_pink', athleteId: 'ath_11', athleteName: 'นางสาวกนกวรรณ สายบัว', jerseyNumber: '8', position: 'หัวเสา' },
      { teamId: 'team_pink', athleteId: 'ath_12', athleteName: 'นางสาวชลธิชา ปานทอง', jerseyNumber: '4', position: 'คู่ผสม' },
      { teamId: 'team_white', athleteId: 'ath_13', athleteName: 'นายปภาวิน เจนจัด', jerseyNumber: '4', position: 'ไม้ที่ 1' },
      { teamId: 'team_white', athleteId: 'ath_14', athleteName: 'นางสาวธนพร บุญมี', jerseyNumber: '6', position: 'ตัวตบหัวเสา' },
      { teamId: 'team_blue', athleteId: 'ath_27', athleteName: 'นายธีรภัทร พงษ์พิพัฒน์', jerseyNumber: '3', position: 'ตัวฟาด' },
      { teamId: 'team_blue', athleteId: 'ath_28', athleteName: 'นายณัฐพงษ์ วัฒนากูล', jerseyNumber: '12', position: 'กองหลัง' },
      { teamId: 'team_yellow', athleteId: 'ath_29', athleteName: 'นายศุภวิชญ์ ธรรมรักษ์', jerseyNumber: '5', position: 'กองหน้า' },
      { teamId: 'team_yellow', athleteId: 'ath_30', athleteName: 'นางสาวภัทรวดี อินทร์แก้ว', jerseyNumber: '10', position: 'ตัวรับอิสระ' },
      { teamId: 'team_green', athleteId: 'ath_15', athleteName: 'นายเตชินท์ นพคุณ', jerseyNumber: '8', position: 'ปีกซ้าย' },
      { teamId: 'team_green', athleteId: 'ath_16', athleteName: 'นางสาวมินตรา สุขใจ', jerseyNumber: '15', position: 'บล็อกกลาง' },
      // ระหว่างมหาลัย — พ.จ.น.ก. 4 สถาบัน
      { teamId: 'team_pjng_a', athleteId: 'ath_17', athleteName: 'นายศุภกร มั่นคง', jerseyNumber: '1', position: 'ตัวเสิร์ฟ' },
      { teamId: 'team_pjng_a', athleteId: 'ath_18', athleteName: 'นายณัฐพล รัตนโชติ', jerseyNumber: '14', position: 'ไม้สุดท้าย' },
      { teamId: 'team_pjng_b', athleteId: 'ath_19', athleteName: 'นายอนุวัฒน์ ชูเกียรติ', jerseyNumber: '3', position: 'ตัวชง' },
      { teamId: 'team_pjng_b', athleteId: 'ath_20', athleteName: 'นายพีรพล เมืองทอง', jerseyNumber: '9', position: 'ตัวฟาด' },
      { teamId: 'team_pjng_c', athleteId: 'ath_21', athleteName: 'นางสาวแพรวา สวัสดี', jerseyNumber: '7', position: 'เดี่ยวหญิง' },
      { teamId: 'team_pjng_c', athleteId: 'ath_22', athleteName: 'นายกฤษณะ บุญเรือง', jerseyNumber: '11', position: 'คู่ผสม' },
      { teamId: 'team_pjng_d', athleteId: 'ath_23', athleteName: 'นายรชต ไชยวัฒน์', jerseyNumber: '10', position: 'กัปตันทีม' },
      { teamId: 'team_pjng_d', athleteId: 'ath_24', athleteName: 'นางสาวอริสรา แก้วใส', jerseyNumber: '4', position: 'ไม้สุดท้าย' },
    ];
    for (const r of sampleRosters) {
      const mId = `${r.teamId}_${r.athleteId}`;
      await upsertDoc(
        'teamAthletes',
        mId,
        {
          teamId: r.teamId,
          athleteId: r.athleteId,
          athleteName: r.athleteName,
          jerseyNumber: r.jerseyNumber,
          position: r.position,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        },
        {
          athleteName: r.athleteName,
          jerseyNumber: r.jerseyNumber,
          position: r.position,
        },
      );
    }

    // 8. Save Matches + Schedules + MatchTeams
    for (const m of seedMatches) {
      const mRef = doc(db, 'matches', m.id);
      const mSnap = await getDoc(mRef);
      const b = writeBatch(db);
      const optionalRuleFields: Record<string, unknown> = {};
      if (typeof m.currentPeriod === 'number') {
        optionalRuleFields.currentPeriod = m.currentPeriod;
      }
      if (m.setScores) {
        optionalRuleFields.setScores = m.setScores;
      }
      if (mSnap.exists()) {
        b.update(mRef, {
          competitionName: m.competitionName,
          categoryType: m.categoryType,
          sportName: m.sportName,
          sportUnit: m.sportUnit,
          scoreType: m.scoreType,
          roundName: m.roundName,
          status: m.status,
          refereeName: cleanText(m.refereeName || safeAdminName, FIELD_LIMITS.fullName),
          matchDate: m.matchDate,
          startTime: m.startTime,
          endTime: m.endTime,
          venue: m.venue,
          participants: m.participants,
          ...optionalRuleFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        b.set(mRef, {
          competitionId: m.competitionId,
          competitionName: m.competitionName,
          categoryType: m.categoryType,
          sportId: m.sportId,
          sportName: m.sportName,
          sportUnit: m.sportUnit,
          scoreType: m.scoreType,
          roundName: m.roundName,
          status: m.status,
          refereeId: '',
          refereeName: cleanText(m.refereeName || safeAdminName, FIELD_LIMITS.fullName),
          matchDate: m.matchDate,
          startTime: m.startTime,
          endTime: m.endTime,
          venue: m.venue,
          participants: m.participants,
          ...optionalRuleFields,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const schRef = doc(db, 'schedules', m.id);
      const schSnap = await getDoc(schRef);
      if (schSnap.exists()) {
        b.update(schRef, {
          matchDate: m.matchDate,
          startTime: m.startTime,
          endTime: m.endTime,
          venue: m.venue,
          updatedAt: serverTimestamp(),
        });
      } else {
        b.set(schRef, {
          matchId: m.id,
          matchDate: m.matchDate,
          startTime: m.startTime,
          endTime: m.endTime,
          venue: m.venue,
          updatedAt: serverTimestamp(),
        });
      }

      for (const p of m.participants) {
        const mtRef = doc(db, 'matchTeams', `${m.id}_${p.teamId}`);
        const mtSnap = await getDoc(mtRef);
        if (mtSnap.exists()) {
          b.update(mtRef, {
            finalScore: p.score,
            result: p.result,
            pointsEarned: p.pointsEarned,
            updatedAt: serverTimestamp(),
          });
        } else {
          b.set(mtRef, {
            matchId: m.id,
            teamId: p.teamId,
            finalScore: p.score,
            result: p.result,
            pointsEarned: p.pointsEarned,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await b.commit();
    }

    // 9. Score Audit Logs (immutable - only create if absent)
    const sampleScoreLogs = [
      { id: 'sc_seed_01', matchId: 'match_live_1', teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', scoreChange: 1, currentScore: 1, note: 'ยิงประตูเปิดเกม นาทีที่ 18', referee: 'อ.สมชาย รักกีฬา' },
      { id: 'sc_seed_02', matchId: 'match_live_1', teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', scoreChange: 1, currentScore: 1, note: 'ตีเสมอจากลูกเตะมุม นาทีที่ 34', referee: 'อ.สมชาย รักกีฬา' },
      { id: 'sc_seed_03', matchId: 'match_live_1', teamId: 'team_red', teamName: 'สีแดงทับทิม (เฟื่องฟ้า)', scoreChange: 1, currentScore: 2, note: 'พลิกขึ้นนำครึ่งหลัง นาทีที่ 62', referee: 'อ.สมชาย รักกีฬา' },
      { id: 'sc_seed_05', matchId: 'match_live_2', teamId: 'team_edu', teamName: 'ครุศาสตร์', scoreChange: 2, currentScore: 54, note: 'Q3 · เลย์อัพเร็วขึ้นนำ', referee: 'ผศ.วีระพงศ์ ชัยมงคล' },
      { id: 'sc_seed_06', matchId: 'match_live_2', teamId: 'team_sci', teamName: 'วิทยาศาสตร์ฯ', scoreChange: 3, currentScore: 52, note: 'Q3 · ยิง 3 แต้มไล่จี้', referee: 'ผศ.วีระพงศ์ ชัยมงคล' },
      { id: 'sc_seed_07', matchId: 'match_live_3', teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', scoreChange: 1, currentScore: 1, note: 'จบเซ็ต 1: NPRU ชนะ 15–12', referee: 'อ.ศุภชัย กล้าหาญ' },
      { id: 'sc_seed_08', matchId: 'match_live_3', teamId: 'team_pjng_b', teamName: 'มรภ.เพชรบุรี', scoreChange: 1, currentScore: 1, note: 'จบเซ็ต 2: PBRU ชนะ 15–13', referee: 'อ.ศุภชัย กล้าหาญ' },
      { id: 'sc_seed_09', matchId: 'match_live_3', teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', scoreChange: 1, currentScore: 11, note: 'เซ็ต 3 · เสิร์ฟเอซนำ (11–10)', referee: 'อ.ศุภชัย กล้าหาญ' },
      { id: 'sc_seed_10', matchId: 'match_fin_1', teamId: 'team_white', teamName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)', scoreChange: 1, currentScore: 2, note: 'จบเซ็ต 3: ชนะ 15–13', referee: 'อ.พิมพ์ชนก ใจดี' },
      { id: 'sc_seed_16', matchId: 'match_fin_4', teamId: 'team_pink', teamName: 'สีชมพูบานเย็น (เฟื่องฟ้า)', scoreChange: 1, currentScore: 2, note: 'จบเกม 2: ชนะ 21–14 คว้าเหรียญทอง', referee: 'อ.พิมพ์ชนก ใจดี' },
      { id: 'sc_seed_17', matchId: 'match_fin_6', teamId: 'team_blue', teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)', scoreChange: 1, currentScore: 2, note: 'จบเซ็ต 3: สีฟ้าไพลิน คว้าเหรียญทอง', referee: 'อ.ศุภชัย กล้าหาญ' },
      { id: 'sc_seed_18', matchId: 'match_fin_9', teamId: 'team_mgmt', teamName: 'วิทยาการจัดการ', scoreChange: 1, currentScore: 2, note: 'จบเซ็ต 3: วจก. ชนะ 15–12', referee: 'อ.พิมพ์ชนก ใจดี' },
      { id: 'sc_seed_19', matchId: 'match_fin_10', teamId: 'team_pjng_c', teamName: 'มรภ.กาญจนบุรี', scoreChange: 1, currentScore: 2, note: 'จบเกม 3: KRU ชนะ 21–17', referee: 'อ.พิมพ์ชนก ใจดี' },
      { id: 'sc_seed_20', matchId: 'match_fin_11', teamId: 'team_pjng_a', teamName: 'มรภ.นครปฐม', scoreChange: 1, currentScore: 3, note: 'ยิงฟรีคิกปิดเกม นาทีที่ 81', referee: 'อ.สมชาย รักกีฬา' },
    ];
    for (const log of sampleScoreLogs) {
      const lRef = doc(db, 'scores', log.id);
      if (!(await getDoc(lRef)).exists()) {
        await setDoc(lRef, {
          matchId: log.matchId,
          teamId: log.teamId,
          teamName: log.teamName,
          updatedBy: adminUid,
          updatedByName: cleanText(log.referee || safeAdminName, FIELD_LIMITS.fullName),
          scoreChange: log.scoreChange,
          currentScore: log.currentScore,
          note: log.note,
          createdAt: serverTimestamp(),
        });
      }
    }

    // 10. Awards (15 clear awards — 5 per competition level, 100% consistent with finished matches)
    const sampleAwards: {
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
    }[] = [
      // ภายในโรงเรียน — เฟื่องฟ้าเกมส์ (5 รางวัล)
      {
        id: 'award_champ_1',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        sportId: '',
        sportName: '',
        teamId: 'team_red',
        teamName: 'สีแดงทับทิม (เฟื่องฟ้า)',
        teamColor: '#DC2626',
        awardType: 'CHAMPION',
        awardName: 'ถ้วยผู้นำคะแนนรวม เฟื่องฟ้าเกมส์ 2569',
      },
      {
        id: 'award_gold_relay_color',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_red',
        teamName: 'สีแดงทับทิม (เฟื่องฟ้า)',
        teamColor: '#DC2626',
        awardType: 'GOLD',
        awardName: 'วิ่งผลัด 4x100 ม. (42 วินาที)',
      },
      {
        id: 'award_gold_takraw',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        sportId: 'sport_takraw',
        sportName: 'เซปักตะกร้อ',
        teamId: 'team_blue',
        teamName: 'สีฟ้าไพลิน (เฟื่องฟ้า)',
        teamColor: '#2563EB',
        awardType: 'GOLD',
        awardName: 'เซปักตะกร้อ ทีมเดี่ยวชาย',
      },
      {
        id: 'award_silver_takraw',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        teamId: 'team_pink',
        teamName: 'สีชมพูบานเย็น (เฟื่องฟ้า)',
        teamColor: '#EC4899',
        awardType: 'GOLD',
        awardName: 'แบดมินตัน คู่ผสม',
      },
      {
        id: 'award_special_2',
        competitionId: 'comp_color_2569',
        competitionName: 'เฟื่องฟ้าเกมส์ ประจำปี 2569',
        sportId: '',
        sportName: '',
        teamId: 'team_white',
        teamName: 'สีขาวพิสุทธิ์ (เฟื่องฟ้า)',
        teamColor: '#FFFFFF',
        awardType: 'SPECIAL',
        awardName: 'ขบวนพาเหรดและกองเชียร์ยอดเยี่ยม',
      },

      // ภายในมหาลัย — 5 คณะ (5 รางวัล)
      {
        id: 'award_gold_1',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_edu',
        teamName: 'ครุศาสตร์',
        teamColor: '#1D4ED8',
        awardType: 'GOLD',
        awardName: 'วิ่งผลัด 4x100 ม. (42 วินาที)',
      },
      {
        id: 'award_silver_1',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_sci',
        teamName: 'วิทยาศาสตร์ฯ',
        teamColor: '#B45309',
        awardType: 'SILVER',
        awardName: 'วิ่งผลัด 4x100 ม. (43 วินาที)',
      },
      {
        id: 'award_gold_2',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        sportId: 'sport_badminton',
        sportName: 'แบดมินตัน',
        teamId: 'team_nurs',
        teamName: 'พยาบาลศาสตร์',
        teamColor: '#7E22CE',
        awardType: 'GOLD',
        awardName: 'แบดมินตัน หญิงคู่',
      },
      {
        id: 'award_special_nrpu',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_mgmt',
        teamName: 'วิทยาการจัดการ',
        teamColor: '#15803D',
        awardType: 'BRONZE',
        awardName: 'วิ่งผลัด 4x100 ม. (44 วินาที)',
      },
      {
        id: 'award_hum_spirit',
        competitionId: 'comp_nrpu_2569',
        competitionName: 'กีฬามหาลัยราชภัฏนครปฐม 2569',
        sportId: '',
        sportName: '',
        teamId: 'team_hum',
        teamName: 'มนุษยศาสตร์ฯ',
        teamColor: '#BE185D',
        awardType: 'SPECIAL',
        awardName: 'ทีมมารยาทและสปิริตยอดเยี่ยม',
      },

      // ระหว่างมหาลัย — พ.จ.น.ก. สัมพันธ์ (5 รางวัล)
      {
        id: 'award_gold_pjng_relay',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_pjng_a',
        teamName: 'มรภ.นครปฐม',
        teamColor: '#991B1B',
        awardType: 'GOLD',
        awardName: 'วิ่งผลัด 4x100 ม. (41 วินาที)',
      },
      {
        id: 'award_silver_pjng_relay',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_pjng_c',
        teamName: 'มรภ.กาญจนบุรี',
        teamColor: '#9D174D',
        awardType: 'SILVER',
        awardName: 'วิ่งผลัด 4x100 ม. (42 วินาที)',
      },
      {
        id: 'award_bronze_pjng_relay',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        sportId: 'sport_athletics',
        sportName: 'วิ่งผลัด 4x100 ม.',
        teamId: 'team_pjng_b',
        teamName: 'มรภ.เพชรบุรี',
        teamColor: '#9A3412',
        awardType: 'BRONZE',
        awardName: 'วิ่งผลัด 4x100 ม. (43 วินาที)',
      },
      {
        id: 'award_special_1',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        sportId: '',
        sportName: '',
        teamId: 'team_pjng_a',
        teamName: 'มรภ.นครปฐม',
        teamColor: '#991B1B',
        awardType: 'CHAMPION',
        awardName: 'ถ้วยคะแนนรวมกีฬาและทักษะวิชาการ',
      },
      {
        id: 'award_mcru_fairplay',
        competitionId: 'comp_pjng_2569',
        competitionName: 'กีฬาและทักษะวิชาการ พ.จ.น.ก. สัมพันธ์ 2569',
        sportId: '',
        sportName: '',
        teamId: 'team_pjng_d',
        teamName: 'มรภ.หมู่บ้านจอมบึง',
        teamColor: '#6E2C3B',
        awardType: 'SPECIAL',
        awardName: 'รางวัลมิตรภาพและแฟร์เพลย์',
      },
    ];

    for (const a of sampleAwards) {
      await upsertDoc(
        'awards',
        a.id,
        {
          competitionId: a.competitionId,
          competitionName: a.competitionName,
          sportId: a.sportId,
          sportName: a.sportName,
          teamId: a.teamId,
          teamName: a.teamName,
          teamColor: a.teamColor,
          awardType: a.awardType,
          awardName: a.awardName,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        },
        {
          competitionName: a.competitionName,
          teamName: a.teamName,
          teamColor: a.teamColor,
          awardType: a.awardType,
          awardName: a.awardName,
          sportId: a.sportId,
          sportName: a.sportName,
        },
      );
    }

    // 11. Sentinel doc (create once if not exists)
    const sentinelRef = doc(db, 'meta', 'seed');
    if (!(await getDoc(sentinelRef)).exists()) {
      await setDoc(sentinelRef, {
        seededBy: adminUid,
        seededAt: serverTimestamp(),
      });
    }

    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'meta/seed');
  }
}
