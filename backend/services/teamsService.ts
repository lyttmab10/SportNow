import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Athlete, Gender, Team, TeamAthlete } from '../../frontend/types.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import {
  cleanSafeUrl,
  cleanText,
  FIELD_LIMITS,
  makeSafeId,
  validateHexColor,
} from '../../frontend/lib/validation.ts';

// =========================================================
// Teams
// =========================================================
export async function createTeam(
  uid: string,
  input: { competitionId: string; name: string; colorCode: string; logoUrl?: string },
): Promise<string> {
  const id = makeSafeId('team');
  try {
    await setDoc(doc(db, 'teams', id), {
      competitionId: input.competitionId,
      name: cleanText(input.name, FIELD_LIMITS.teamName),
      colorCode: validateHexColor(input.colorCode),
      logoUrl: cleanSafeUrl(input.logoUrl || ''),
      wins: 0,
      draws: 0,
      losses: 0,
      totalPoints: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teams/${id}`);
  }
}

export async function updateTeam(
  id: string,
  input: { name: string; colorCode: string; logoUrl?: string },
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      name: cleanText(input.name, FIELD_LIMITS.teamName),
      colorCode: validateHexColor(input.colorCode),
      updatedAt: serverTimestamp(),
    };
    if (input.logoUrl !== undefined) {
      payload.logoUrl = cleanSafeUrl(input.logoUrl);
    }
    await updateDoc(doc(db, 'teams', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teams/${id}`);
  }
}

export async function deleteTeam(id: string): Promise<void> {
  try {
    const teamMembersSnap = await getDocs(
      query(collection(db, 'teamAthletes'), where('teamId', '==', id), limit(500)),
    );
    const affectedAthleteIds = Array.from(
      new Set(
        teamMembersSnap.docs
          .map((d) => (d.data() as { athleteId?: string }).athleteId)
          .filter((aid): aid is string => Boolean(aid)),
      ),
    );
    const removedMembershipIds = new Set(teamMembersSnap.docs.map((d) => d.id));

    // Delete team doc and its teamAthletes memberships in batches
    const memberDocs = teamMembersSnap.docs;
    if (memberDocs.length === 0) {
      await deleteDoc(doc(db, 'teams', id));
    } else {
      const CHUNK = 400;
      for (let i = 0; i < memberDocs.length; i += CHUNK) {
        const batch = writeBatch(db);
        if (i === 0) batch.delete(doc(db, 'teams', id));
        for (const md of memberDocs.slice(i, i + CHUNK)) {
          batch.delete(md.ref);
        }
        await batch.commit();
      }
    }

    // Best-effort cleanup of orphan central athlete docs no longer in any team
    if (affectedAthleteIds.length > 0) {
      const allMemSnap = await getDocs(query(collection(db, 'teamAthletes'), limit(1000)));
      const stillReferenced = new Set<string>();
      for (const d of allMemSnap.docs) {
        if (removedMembershipIds.has(d.id)) continue;
        const aid = (d.data() as { athleteId?: string }).athleteId;
        if (aid) stillReferenced.add(aid);
      }
      const orphans = affectedAthleteIds.filter((aid) => !stillReferenced.has(aid));
      for (let i = 0; i < orphans.length; i += 400) {
        const batch = writeBatch(db);
        for (const aid of orphans.slice(i, i + 400)) {
          batch.delete(doc(db, 'athletes', aid));
        }
        await batch.commit();
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `teams/${id}`);
  }
}

export async function createTeamsBulk(
  uid: string,
  competitionId: string,
  items: { name: string; colorCode: string }[],
): Promise<number> {
  if (items.length === 0) return 0;
  const CHUNK_SIZE = 200;
  let createdCount = 0;
  try {
    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      const slice = items.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of slice) {
        const id = makeSafeId('team');
        batch.set(doc(db, 'teams', id), {
          competitionId,
          name: cleanText(item.name, FIELD_LIMITS.teamName),
          colorCode: validateHexColor(item.colorCode),
          logoUrl: '',
          wins: 0,
          draws: 0,
          losses: 0,
          totalPoints: 0,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        createdCount += 1;
      }
      await batch.commit();
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'teams');
  }
}

// =========================================================
// Athletes (staff-only) & Team Rosters
// =========================================================
export async function listAthletes(): Promise<Athlete[]> {
  try {
    const q = query(collection(db, 'athletes'), orderBy('fullName', 'asc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Athlete, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'athletes');
  }
}

export async function createAthlete(
  uid: string,
  input: { studentId: string; fullName: string; gender: Gender; department: string },
): Promise<string> {
  const id = makeSafeId('ath');
  try {
    await setDoc(doc(db, 'athletes', id), {
      studentId: cleanText(input.studentId, FIELD_LIMITS.studentId),
      fullName: cleanText(input.fullName, FIELD_LIMITS.fullName),
      gender: input.gender,
      department: cleanText(input.department, FIELD_LIMITS.department),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `athletes/${id}`);
  }
}

export function makeTeamAthleteMembershipId(
  teamId: string,
  athleteId: string,
  sportId?: string,
): string {
  const cleanSportId = (sportId || '').trim();
  const raw = cleanSportId ? `${teamId}_${athleteId}_${cleanSportId}` : `${teamId}_${athleteId}`;
  return raw.slice(0, FIELD_LIMITS.id);
}

export async function createAthletesBulk(
  uid: string,
  items: {
    existingAthleteId?: string;
    studentId: string;
    fullName: string;
    gender: Gender;
    department: string;
    teamId?: string;
    jerseyNumber?: string;
    position?: string;
    sportId?: string;
    sportName?: string;
  }[],
): Promise<{ createdCount: number; assignedCount: number; reusedCount: number }> {
  if (items.length === 0) return { createdCount: 0, assignedCount: 0, reusedCount: 0 };
  const CHUNK_SIZE = 200;
  const newAthleteDocs: {
    athleteId: string;
    studentId: string;
    fullName: string;
    gender: Gender;
    department: string;
  }[] = [];
  const createdIdByPersonKey = new Map<string, string>();
  const reusedIdSet = new Set<string>();
  const teamAssignments: {
    athleteId: string;
    athleteName: string;
    teamId: string;
    jerseyNumber: string;
    position: string;
    sportId: string;
    sportName: string;
  }[] = [];

  const personKeyOf = (fullName: string, studentId: string) =>
    `${fullName.replace(/\s+/g, ' ').trim().toLowerCase()}|${studentId.replace(/\s+/g, ' ').trim().toLowerCase()}`;

  try {
    // Separate brand-new athletes from existing central-registry athletes,
    // and share one athleteId when the same person appears for multiple sports in one batch.
    for (const item of items) {
      const athleteName = cleanText(item.fullName, FIELD_LIMITS.fullName);
      const studentId = cleanText(item.studentId || '', FIELD_LIMITS.studentId);
      const sportId = cleanText(item.sportId || '', FIELD_LIMITS.id);
      const sportName = cleanText(item.sportName || '', FIELD_LIMITS.sportName);
      const pKey = personKeyOf(athleteName, studentId);

      let athleteId = item.existingAthleteId || createdIdByPersonKey.get(pKey) || '';
      if (item.existingAthleteId) {
        reusedIdSet.add(item.existingAthleteId);
      } else if (!athleteId) {
        athleteId = makeSafeId('ath');
        createdIdByPersonKey.set(pKey, athleteId);
        newAthleteDocs.push({
          athleteId,
          studentId,
          fullName: athleteName,
          gender: item.gender,
          department: cleanText(item.department || '', FIELD_LIMITS.department),
        });
      }

      if (item.teamId) {
        teamAssignments.push({
          athleteId,
          athleteName,
          teamId: item.teamId,
          jerseyNumber: cleanText(item.jerseyNumber || '', FIELD_LIMITS.jerseyNumber),
          position: cleanText(item.position || '', FIELD_LIMITS.position),
          sportId,
          sportName,
        });
      }
    }

    // Commit new athletes first so Firestore rules exists() check passes for teamAthletes
    for (let i = 0; i < newAthleteDocs.length; i += CHUNK_SIZE) {
      const slice = newAthleteDocs.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const rec of slice) {
        batch.set(doc(db, 'athletes', rec.athleteId), {
          studentId: rec.studentId,
          fullName: rec.fullName,
          gender: rec.gender,
          department: rec.department,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    let assignedCount = 0;
    for (const rec of teamAssignments) {
      const membershipId = makeTeamAthleteMembershipId(rec.teamId, rec.athleteId, rec.sportId);
      const mRef = doc(db, 'teamAthletes', membershipId);
      const snap = await getDoc(mRef);
      if (snap.exists()) {
        const patch: Record<string, string> = {
          athleteName: rec.athleteName,
          jerseyNumber: rec.jerseyNumber,
          position: rec.position,
        };
        if (rec.sportId || rec.sportName) {
          patch.sportId = rec.sportId;
          patch.sportName = rec.sportName;
        }
        await updateDoc(mRef, patch);
      } else {
        await setDoc(mRef, {
          teamId: rec.teamId,
          athleteId: rec.athleteId,
          athleteName: rec.athleteName,
          jerseyNumber: rec.jerseyNumber,
          position: rec.position,
          sportId: rec.sportId,
          sportName: rec.sportName,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }
      assignedCount += 1;
    }

    return {
      createdCount: newAthleteDocs.length,
      assignedCount,
      reusedCount: reusedIdSet.size,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'athletes');
  }
}

export async function updateAthlete(
  id: string,
  input: { studentId: string; fullName: string; gender: Gender; department: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'athletes', id), {
      studentId: cleanText(input.studentId, FIELD_LIMITS.studentId),
      fullName: cleanText(input.fullName, FIELD_LIMITS.fullName),
      gender: input.gender,
      department: cleanText(input.department, FIELD_LIMITS.department),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `athletes/${id}`);
  }
}

export async function deleteAthlete(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'athletes', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `athletes/${id}`);
  }
}

export async function listTeamAthletes(teamId: string): Promise<TeamAthlete[]> {
  try {
    const q = query(collection(db, 'teamAthletes'), where('teamId', '==', teamId), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamAthlete, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teamAthletes');
  }
}

export async function listAllTeamAthletes(): Promise<TeamAthlete[]> {
  try {
    const q = query(collection(db, 'teamAthletes'), limit(1000));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamAthlete, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teamAthletes');
  }
}

export async function addAthleteToTeam(
  uid: string,
  input: {
    teamId: string;
    athleteId: string;
    athleteName: string;
    jerseyNumber: string;
    position: string;
    sportId?: string;
    sportName?: string;
  },
): Promise<string> {
  const membershipId = makeTeamAthleteMembershipId(input.teamId, input.athleteId, input.sportId);
  const payload: Record<string, unknown> = {
    teamId: input.teamId,
    athleteId: input.athleteId,
    athleteName: cleanText(input.athleteName, FIELD_LIMITS.fullName),
    jerseyNumber: cleanText(input.jerseyNumber, FIELD_LIMITS.jerseyNumber),
    position: cleanText(input.position, FIELD_LIMITS.position),
    createdBy: uid,
    createdAt: serverTimestamp(),
  };
  if (input.sportId !== undefined) {
    payload.sportId = cleanText(input.sportId, FIELD_LIMITS.id);
  }
  if (input.sportName !== undefined) {
    payload.sportName = cleanText(input.sportName, FIELD_LIMITS.sportName);
  }
  try {
    await setDoc(doc(db, 'teamAthletes', membershipId), payload);
    return membershipId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teamAthletes/${membershipId}`);
  }
}

export async function createAthleteAndAssignToTeam(
  uid: string,
  input: {
    teamId: string;
    studentId: string;
    fullName: string;
    gender: Gender;
    department: string;
    jerseyNumber: string;
    position: string;
    sportId?: string;
    sportName?: string;
  },
): Promise<{ athleteId: string; membershipId: string }> {
  // Commit athlete document first so Firestore rules exists() check passes for teamAthletes
  const athleteId = await createAthlete(uid, {
    studentId: input.studentId,
    fullName: input.fullName,
    gender: input.gender,
    department: input.department,
  });
  const membershipId = await addAthleteToTeam(uid, {
    teamId: input.teamId,
    athleteId,
    athleteName: input.fullName,
    jerseyNumber: input.jerseyNumber,
    position: input.position,
    sportId: input.sportId,
    sportName: input.sportName,
  });
  return { athleteId, membershipId };
}

export async function updateTeamAthlete(
  membershipId: string,
  input: {
    athleteName: string;
    jerseyNumber: string;
    position: string;
    sportId?: string;
    sportName?: string;
  },
): Promise<void> {
  const payload: Record<string, unknown> = {
    athleteName: cleanText(input.athleteName, FIELD_LIMITS.fullName),
    jerseyNumber: cleanText(input.jerseyNumber, FIELD_LIMITS.jerseyNumber),
    position: cleanText(input.position, FIELD_LIMITS.position),
  };
  if (input.sportId !== undefined) {
    payload.sportId = cleanText(input.sportId, FIELD_LIMITS.id);
  }
  if (input.sportName !== undefined) {
    payload.sportName = cleanText(input.sportName, FIELD_LIMITS.sportName);
  }
  try {
    await updateDoc(doc(db, 'teamAthletes', membershipId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teamAthletes/${membershipId}`);
  }
}

export async function removeAthleteFromTeam(membershipId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamAthletes', membershipId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `teamAthletes/${membershipId}`);
  }
}

