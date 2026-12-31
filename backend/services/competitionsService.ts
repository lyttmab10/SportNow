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
import { CATEGORY_COVER_IMAGES, type Competition, type ScoreType, type Sport } from '../../frontend/types.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import {
  cleanSafeUrl,
  cleanText,
  FIELD_LIMITS,
  makeSafeId,
  validateDate,
} from '../../frontend/lib/validation.ts';

export async function listCompetitions(): Promise<Competition[]> {
  try {
    const q = query(collection(db, 'competitions'), orderBy('startDate', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'competitions');
  }
}

export async function listSports(): Promise<Sport[]> {
  try {
    const q = query(collection(db, 'sports'), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sport, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'sports');
  }
}

// =========================================================
// Competitions
// =========================================================
export async function createCompetition(
  uid: string,
  input: {
    name: string;
    categoryType: string;
    description: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
    coverImage?: string;
  },
): Promise<string> {
  const id = makeSafeId('comp');
  const path = `competitions/${id}`;
  const categoryType = cleanText(input.categoryType, FIELD_LIMITS.categoryType);
  const coverImage = cleanSafeUrl(input.coverImage || CATEGORY_COVER_IMAGES[categoryType] || '');
  try {
    await setDoc(doc(db, 'competitions', id), {
      name: cleanText(input.name, FIELD_LIMITS.competitionName),
      categoryType,
      description: cleanText(input.description, FIELD_LIMITS.description),
      startDate: validateDate(input.startDate),
      endDate: validateDate(input.endDate),
      isActive: Boolean(input.isActive),
      coverImage,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCompetition(
  id: string,
  input: {
    name: string;
    categoryType: string;
    description: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
    coverImage?: string;
  },
): Promise<void> {
  const path = `competitions/${id}`;
  const categoryType = cleanText(input.categoryType, FIELD_LIMITS.categoryType);
  try {
    await updateDoc(doc(db, 'competitions', id), {
      name: cleanText(input.name, FIELD_LIMITS.competitionName),
      categoryType,
      description: cleanText(input.description, FIELD_LIMITS.description),
      startDate: validateDate(input.startDate),
      endDate: validateDate(input.endDate),
      isActive: Boolean(input.isActive),
      coverImage: cleanSafeUrl(input.coverImage ?? CATEGORY_COVER_IMAGES[categoryType] ?? ''),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCompetition(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'competitions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `competitions/${id}`);
  }
}

// =========================================================
// Sports
// =========================================================
export async function createSport(
  uid: string,
  input: { name: string; scoreType: ScoreType; teamSize: number; unit: string },
): Promise<string> {
  const id = makeSafeId('sport');
  try {
    await setDoc(doc(db, 'sports', id), {
      name: cleanText(input.name, FIELD_LIMITS.sportName),
      scoreType: input.scoreType,
      teamSize: Math.max(1, Math.min(50, Math.round(input.teamSize))),
      unit: cleanText(input.unit, FIELD_LIMITS.unit),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `sports/${id}`);
  }
}

export async function updateSport(
  id: string,
  input: { name: string; scoreType: ScoreType; teamSize: number; unit: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'sports', id), {
      name: cleanText(input.name, FIELD_LIMITS.sportName),
      scoreType: input.scoreType,
      teamSize: Math.max(1, Math.min(50, Math.round(input.teamSize))),
      unit: cleanText(input.unit, FIELD_LIMITS.unit),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sports/${id}`);
  }
}

export async function deleteSport(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sports', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sports/${id}`);
  }
}

