import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  normalizeUserRole,
  type Award,
  type AwardType,
  type Competition,
  type Sport,
  type Team,
  type UserProfile,
  type UserRole,
} from '../../frontend/types.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import { cleanText, FIELD_LIMITS, makeSafeId, validateHexColor } from '../../frontend/lib/validation.ts';
import { isSuperAdminEmail } from './shared.ts';

export async function listAwards(): Promise<Award[]> {
  try {
    const q = query(collection(db, 'awards'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Award, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'awards');
  }
}

// =========================================================
// Awards
// =========================================================
export async function createAward(
  uid: string,
  input: {
    competition: Competition;
    sport?: Sport | null;
    team: Team;
    awardType: AwardType;
    awardName: string;
  },
): Promise<string> {
  const id = makeSafeId('award');
  try {
    await setDoc(doc(db, 'awards', id), {
      competitionId: input.competition.id,
      competitionName: cleanText(input.competition.name, FIELD_LIMITS.competitionName),
      sportId: input.sport ? input.sport.id : '',
      sportName: input.sport ? cleanText(input.sport.name, FIELD_LIMITS.sportName) : '',
      teamId: input.team.id,
      teamName: cleanText(input.team.name, FIELD_LIMITS.teamName),
      teamColor: validateHexColor(input.team.colorCode),
      awardType: input.awardType,
      awardName: cleanText(input.awardName, FIELD_LIMITS.awardName),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `awards/${id}`);
  }
}

export async function updateAward(
  id: string,
  input: { awardType: AwardType; awardName: string; sportId: string; sportName: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'awards', id), {
      awardType: input.awardType,
      awardName: cleanText(input.awardName, FIELD_LIMITS.awardName),
      sportId: input.sportId ? cleanText(input.sportId, FIELD_LIMITS.id) : '',
      sportName: input.sportName ? cleanText(input.sportName, FIELD_LIMITS.sportName) : '',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `awards/${id}`);
  }
}

export async function deleteAward(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'awards', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `awards/${id}`);
  }
}

// =========================================================
// Users (Admin RBAC Management)
// =========================================================
export async function listAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as UserProfile;
      return { ...data, role: normalizeUserRole(data.role) };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserRole(
  targetUid: string,
  role: UserRole,
  isActive: boolean,
  fullName: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      isActive,
      fullName: cleanText(fullName, FIELD_LIMITS.fullName),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
  }
}

