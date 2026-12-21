import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ActivityEntry, Category, ParentAccount, PledgeEntry, StudentProfile } from '../types';
import {
  ATAA_TEAMS,
  CATEGORIES,
  LIMITS,
  sanitizePlainText,
  START_DATE,
} from '../utils/nerdathon';
import { db, handleFirestoreError, OperationType } from './firebase';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_DATE_REGEX = /^202[67]-[01][0-9]-[0-3][0-9]$/;

function ensureValidId(id: string): string {
  return SAFE_ID_REGEX.test(id) ? id : crypto.randomUUID();
}

function buildParentCreatePayload(uid: string, account: ParentAccount) {
  return {
    ownerId: uid,
    parentName: sanitizePlainText(account.parentName, LIMITS.parentName),
    parentEmail: sanitizePlainText(account.parentEmail, LIMITS.parentEmail),
    defaultInitials: sanitizePlainText(
      account.defaultInitials.toUpperCase(),
      LIMITS.defaultInitials
    ),
    parentSignature: sanitizePlainText(account.parentSignature, LIMITS.parentSignature),
    activeStudentId: SAFE_ID_REGEX.test(account.activeStudentId) ? account.activeStudentId : '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildParentUpdatePayload(account: ParentAccount) {
  return {
    parentName: sanitizePlainText(account.parentName, LIMITS.parentName),
    parentEmail: sanitizePlainText(account.parentEmail, LIMITS.parentEmail),
    defaultInitials: sanitizePlainText(
      account.defaultInitials.toUpperCase(),
      LIMITS.defaultInitials
    ),
    parentSignature: sanitizePlainText(account.parentSignature, LIMITS.parentSignature),
    activeStudentId: SAFE_ID_REGEX.test(account.activeStudentId) ? account.activeStudentId : '',
    updatedAt: serverTimestamp(),
  };
}

function buildStudentCreatePayload(uid: string, student: StudentProfile) {
  const safeTeam =
    sanitizePlainText(student.teamName.trim(), LIMITS.teamName) || ATAA_TEAMS[0];
  return {
    ownerId: uid,
    studentName: sanitizePlainText(student.studentName, LIMITS.studentName),
    teamName: safeTeam,
    dailyGoalMinutes: Math.min(
      LIMITS.maxDailyGoal,
      Math.max(LIMITS.minDailyGoal, Math.round(student.dailyGoalMinutes || 30))
    ),
    singlePaymentBonus: Boolean(student.singlePaymentBonus),
    parentSignature: sanitizePlainText(student.parentSignature, LIMITS.parentSignature),
    paymentConfirmed: Boolean(student.paymentConfirmed),
    emailSent: Boolean(student.emailSent),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildStudentUpdatePayload(student: StudentProfile) {
  const safeTeam =
    sanitizePlainText(student.teamName.trim(), LIMITS.teamName) || ATAA_TEAMS[0];
  return {
    studentName: sanitizePlainText(student.studentName, LIMITS.studentName),
    teamName: safeTeam,
    dailyGoalMinutes: Math.min(
      LIMITS.maxDailyGoal,
      Math.max(LIMITS.minDailyGoal, Math.round(student.dailyGoalMinutes || 30))
    ),
    singlePaymentBonus: Boolean(student.singlePaymentBonus),
    parentSignature: sanitizePlainText(student.parentSignature, LIMITS.parentSignature),
    paymentConfirmed: Boolean(student.paymentConfirmed),
    emailSent: Boolean(student.emailSent),
    updatedAt: serverTimestamp(),
  };
}

function buildActivityCreatePayload(
  uid: string,
  studentId: string,
  entry: ActivityEntry
) {
  const safeCategory: Category = CATEGORIES.includes(entry.category)
    ? entry.category
    : 'BUILD IT';
  const safeDate = SAFE_DATE_REGEX.test(entry.date) ? entry.date : START_DATE;
  return {
    ownerId: uid,
    studentId,
    date: safeDate,
    category: safeCategory,
    description: sanitizePlainText(entry.description, LIMITS.description),
    minutes: Math.min(
      LIMITS.maxMinutes,
      Math.max(LIMITS.minMinutes, Math.round(entry.minutes || 1))
    ),
    parentInitials: sanitizePlainText(
      entry.parentInitials.toUpperCase(),
      LIMITS.defaultInitials
    ),
    nonMeetingConfirmed: Boolean(entry.nonMeetingConfirmed),
    createdAt: serverTimestamp(),
  };
}

function buildPledgeCreatePayload(
  uid: string,
  studentId: string,
  pledge: PledgeEntry
) {
  return {
    ownerId: uid,
    studentId,
    sponsorName:
      sanitizePlainText(pledge.sponsorName.trim(), LIMITS.sponsorName) || 'Sponsor',
    contact: sanitizePlainText(pledge.contact, LIMITS.contact),
    mode: pledge.mode === 'per_min' ? 'per_min' : 'flat',
    rate: Math.min(LIMITS.maxRate, Math.max(0.01, Number(pledge.rate) || 1)),
    collected: Boolean(pledge.collected),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function loadCloudFamily(uid: string): Promise<ParentAccount | null> {
  const userPath = `users/${uid}`;
  let userSnap;
  try {
    userSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!userSnap.exists()) {
    return null;
  }

  const userData = userSnap.data();
  const studentsPath = `users/${uid}/students`;
  let studentSnaps;
  try {
    const sq = query(
      collection(db, 'users', uid, 'students'),
      where('ownerId', '==', uid),
      limit(20)
    );
    studentSnaps = await getDocs(sq);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, studentsPath);
  }

  const students: StudentProfile[] = [];
  for (const sDoc of studentSnaps.docs) {
    const sData = sDoc.data();
    const studentId = sDoc.id;

    const actPath = `users/${uid}/students/${studentId}/activities`;
    let actSnaps;
    try {
      const aq = query(
        collection(db, 'users', uid, 'students', studentId, 'activities'),
        where('ownerId', '==', uid),
        limit(200)
      );
      actSnaps = await getDocs(aq);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, actPath);
    }

    const pledgePath = `users/${uid}/students/${studentId}/pledges`;
    let pledgeSnaps;
    try {
      const pq = query(
        collection(db, 'users', uid, 'students', studentId, 'pledges'),
        where('ownerId', '==', uid),
        limit(100)
      );
      pledgeSnaps = await getDocs(pq);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, pledgePath);
    }

    const activities: ActivityEntry[] = actSnaps.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        date: String(data.date ?? START_DATE),
        category: CATEGORIES.includes(data.category as Category)
          ? (data.category as Category)
          : 'BUILD IT',
        description: String(data.description ?? ''),
        minutes: Number(data.minutes ?? 0),
        parentInitials: String(data.parentInitials ?? ''),
        nonMeetingConfirmed: Boolean(data.nonMeetingConfirmed),
      };
    });

    const pledges: PledgeEntry[] = pledgeSnaps.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        sponsorName: String(data.sponsorName ?? ''),
        contact: String(data.contact ?? ''),
        mode: data.mode === 'per_min' ? 'per_min' : 'flat',
        rate: Number(data.rate ?? 0),
        collected: Boolean(data.collected),
      };
    });

    students.push({
      id: studentId,
      studentName: String(sData.studentName ?? ''),
      teamName: String(sData.teamName ?? ATAA_TEAMS[0]),
      dailyGoalMinutes: Number(sData.dailyGoalMinutes ?? 30),
      singlePaymentBonus: Boolean(sData.singlePaymentBonus),
      parentSignature: String(sData.parentSignature ?? ''),
      paymentConfirmed: Boolean(sData.paymentConfirmed),
      emailSent: Boolean(sData.emailSent),
      activities,
      pledges,
    });
  }

  if (students.length === 0) {
    return null;
  }

  const activeStudentId = students.some((s) => s.id === userData.activeStudentId)
    ? String(userData.activeStudentId)
    : students[0].id;

  return {
    parentName: String(userData.parentName ?? ''),
    parentEmail: String(userData.parentEmail ?? ''),
    defaultInitials: String(userData.defaultInitials ?? ''),
    parentSignature: String(userData.parentSignature ?? ''),
    activeStudentId,
    students,
  };
}

export async function saveFullFamilyToCloud(
  uid: string,
  account: ParentAccount
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const userPath = `users/${uid}`;

  let userExists = false;
  try {
    const snap = await getDoc(userRef);
    userExists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  // Upsert parent root document first
  try {
    if (userExists) {
      await updateDoc(userRef, buildParentUpdatePayload(account));
    } else {
      await setDoc(userRef, buildParentCreatePayload(uid, account));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // Upsert students, activities, and pledges cleanly
  for (const student of account.students.slice(0, 20)) {
    const sid = ensureValidId(student.id);
    const studentRef = doc(db, 'users', uid, 'students', sid);
    const studentPath = `users/${uid}/students/${sid}`;

    let studentExists = false;
    try {
      const snap = await getDoc(studentRef);
      studentExists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, studentPath);
    }

    try {
      if (studentExists) {
        await updateDoc(studentRef, buildStudentUpdatePayload(student));
      } else {
        await setDoc(studentRef, buildStudentCreatePayload(uid, student));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, studentPath);
    }

    // Batch create missing activities & upsert pledges (respecting 500-op Firestore batch limit)
    const batch = writeBatch(db);
    let opCount = 0;

    for (const act of student.activities.slice(0, 200)) {
      const aid = ensureValidId(act.id);
      const actRef = doc(db, 'users', uid, 'students', sid, 'activities', aid);
      const existingAct = await getDoc(actRef);
      if (!existingAct.exists()) {
        batch.set(actRef, buildActivityCreatePayload(uid, sid, act));
        opCount++;
      }
    }

    for (const pledge of student.pledges.slice(0, 100)) {
      const pid = ensureValidId(pledge.id);
      const pledgeRef = doc(db, 'users', uid, 'students', sid, 'pledges', pid);
      const existingPledge = await getDoc(pledgeRef);
      if (existingPledge.exists()) {
        batch.update(pledgeRef, {
          sponsorName:
            sanitizePlainText(pledge.sponsorName.trim(), LIMITS.sponsorName) || 'Sponsor',
          contact: sanitizePlainText(pledge.contact, LIMITS.contact),
          mode: pledge.mode === 'per_min' ? 'per_min' : 'flat',
          rate: Math.min(LIMITS.maxRate, Math.max(0.01, Number(pledge.rate) || 1)),
          collected: Boolean(pledge.collected),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(pledgeRef, buildPledgeCreatePayload(uid, sid, pledge));
      }
      opCount++;
    }

    if (opCount > 0) {
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, studentPath);
      }
    }
  }
}

export async function syncParentMetadataToCloud(
  uid: string,
  account: ParentAccount
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      await updateDoc(userRef, buildParentUpdatePayload(account));
    } else {
      await setDoc(userRef, buildParentCreatePayload(uid, account));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncStudentProfileToCloud(
  uid: string,
  account: ParentAccount,
  student: StudentProfile
): Promise<void> {
  const sid = ensureValidId(student.id);
  const studentRef = doc(db, 'users', uid, 'students', sid);
  const path = `users/${uid}/students/${sid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      await setDoc(doc(db, 'users', uid), buildParentCreatePayload(uid, account));
    }
    const snap = await getDoc(studentRef);
    if (snap.exists()) {
      await updateDoc(studentRef, buildStudentUpdatePayload(student));
    } else {
      await setDoc(studentRef, buildStudentCreatePayload(uid, student));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStudentFromCloud(
  uid: string,
  studentId: string
): Promise<void> {
  const sid = ensureValidId(studentId);
  const studentPath = `users/${uid}/students/${sid}`;
  try {
    // Clean up child activities & pledges first
    const actSnaps = await getDocs(
      query(
        collection(db, 'users', uid, 'students', sid, 'activities'),
        where('ownerId', '==', uid),
        limit(200)
      )
    );
    const pledgeSnaps = await getDocs(
      query(
        collection(db, 'users', uid, 'students', sid, 'pledges'),
        where('ownerId', '==', uid),
        limit(100)
      )
    );
    const batch = writeBatch(db);
    actSnaps.docs.forEach((d) => batch.delete(d.ref));
    pledgeSnaps.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'students', sid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, studentPath);
  }
}

export async function createActivityInCloud(
  uid: string,
  account: ParentAccount,
  student: StudentProfile,
  entry: ActivityEntry
): Promise<void> {
  const sid = ensureValidId(student.id);
  const aid = ensureValidId(entry.id);
  const path = `users/${uid}/students/${sid}/activities/${aid}`;
  try {
    const studentRef = doc(db, 'users', uid, 'students', sid);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) {
      await syncStudentProfileToCloud(uid, account, student);
    }
    await setDoc(
      doc(db, 'users', uid, 'students', sid, 'activities', aid),
      buildActivityCreatePayload(uid, sid, entry)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteActivityInCloud(
  uid: string,
  studentId: string,
  activityId: string
): Promise<void> {
  const sid = ensureValidId(studentId);
  const aid = ensureValidId(activityId);
  const path = `users/${uid}/students/${sid}/activities/${aid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'students', sid, 'activities', aid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPledgeInCloud(
  uid: string,
  account: ParentAccount,
  student: StudentProfile,
  pledge: PledgeEntry
): Promise<void> {
  const sid = ensureValidId(student.id);
  const pid = ensureValidId(pledge.id);
  const path = `users/${uid}/students/${sid}/pledges/${pid}`;
  try {
    const studentRef = doc(db, 'users', uid, 'students', sid);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) {
      await syncStudentProfileToCloud(uid, account, student);
    }
    await setDoc(
      doc(db, 'users', uid, 'students', sid, 'pledges', pid),
      buildPledgeCreatePayload(uid, sid, pledge)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePledgeCollectedInCloud(
  uid: string,
  studentId: string,
  pledgeId: string,
  collected: boolean
): Promise<void> {
  const sid = ensureValidId(studentId);
  const pid = ensureValidId(pledgeId);
  const path = `users/${uid}/students/${sid}/pledges/${pid}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'students', sid, 'pledges', pid), {
      collected,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePledgeInCloud(
  uid: string,
  studentId: string,
  pledgeId: string
): Promise<void> {
  const sid = ensureValidId(studentId);
  const pid = ensureValidId(pledgeId);
  const path = `users/${uid}/students/${sid}/pledges/${pid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'students', sid, 'pledges', pid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function mergeAccounts(cloud: ParentAccount, local: ParentAccount): ParentAccount {
  const byId = new Map<string, StudentProfile>();
  for (const s of cloud.students) {
    byId.set(s.id, {
      ...s,
      activities: [...s.activities],
      pledges: [...s.pledges],
    });
  }

  for (const ls of local.students) {
    const existing = byId.get(ls.id);
    if (!existing) {
      if (ls.studentName.trim() || ls.activities.length > 0 || ls.pledges.length > 0) {
        byId.set(ls.id, {
          ...ls,
          activities: [...ls.activities],
          pledges: [...ls.pledges],
        });
      }
      continue;
    }

    const actIds = new Set(existing.activities.map((a) => a.id));
    for (const la of ls.activities) {
      if (!actIds.has(la.id)) existing.activities.push(la);
    }

    const pledgeIds = new Set(existing.pledges.map((p) => p.id));
    for (const lp of ls.pledges) {
      if (!pledgeIds.has(lp.id)) existing.pledges.push(lp);
    }
  }

  const mergedStudents = Array.from(byId.values()).slice(0, 20);
  const activeStudentId = mergedStudents.some((s) => s.id === cloud.activeStudentId)
    ? cloud.activeStudentId
    : mergedStudents[0].id;

  return {
    parentName: cloud.parentName || local.parentName,
    parentEmail: cloud.parentEmail || local.parentEmail,
    defaultInitials: cloud.defaultInitials || local.defaultInitials,
    parentSignature: cloud.parentSignature || local.parentSignature,
    activeStudentId,
    students: mergedStudents,
  };
}
