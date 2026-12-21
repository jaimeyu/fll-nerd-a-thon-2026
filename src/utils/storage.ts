import { ActivityEntry, Category, ParentAccount, PledgeEntry, StudentProfile } from '../types';
import {
  ATAA_TEAMS,
  CATEGORIES,
  createBlankStudent,
  LIMITS,
  sanitizePlainText,
  START_DATE,
} from './nerdathon';

export const STORAGE_KEY = 'fll_nerdathon_2026_family_v2';
export const TOUR_DISMISSED_KEY = 'fll_nerdathon_2026_tour_done_v1';
const LEGACY_STORAGE_KEY = 'fll_nerdathon_2026_v1';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_DATE_REGEX = /^202[67]-[01][0-9]-[0-3][0-9]$/;

export function createDefaultAccount(): ParentAccount {
  const firstStudent = createBlankStudent({
    studentName: '',
    teamName: ATAA_TEAMS[0],
  });

  return {
    parentName: '',
    parentEmail: '',
    defaultInitials: '',
    parentSignature: '',
    activeStudentId: firstStudent.id,
    students: [firstStudent],
  };
}

function sanitizeId(rawId: unknown): string {
  if (typeof rawId === 'string' && SAFE_ID_REGEX.test(rawId)) {
    return rawId;
  }
  return crypto.randomUUID();
}

function sanitizeActivity(raw: unknown): ActivityEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const category = CATEGORIES.includes(obj.category as Category)
    ? (obj.category as Category)
    : 'BUILD IT';
  const date =
    typeof obj.date === 'string' && SAFE_DATE_REGEX.test(obj.date) ? obj.date : START_DATE;
  const rawMinutes = Number(obj.minutes);
  const minutes = Number.isFinite(rawMinutes)
    ? Math.min(LIMITS.maxMinutes, Math.max(LIMITS.minMinutes, Math.round(rawMinutes)))
    : 30;

  return {
    id: sanitizeId(obj.id),
    date,
    category,
    description: sanitizePlainText(
      typeof obj.description === 'string' ? obj.description : '',
      LIMITS.description
    ),
    minutes,
    parentInitials: sanitizePlainText(
      typeof obj.parentInitials === 'string' ? obj.parentInitials.toUpperCase() : '',
      LIMITS.defaultInitials
    ),
    nonMeetingConfirmed: Boolean(obj.nonMeetingConfirmed),
  };
}

function sanitizePledge(raw: unknown): PledgeEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const sponsorName = sanitizePlainText(
    typeof obj.sponsorName === 'string' ? obj.sponsorName.trim() : '',
    LIMITS.sponsorName
  );
  if (!sponsorName) return null;

  const mode = obj.mode === 'per_min' ? 'per_min' : 'flat';
  const rawRate = Number(obj.rate);
  const rate =
    Number.isFinite(rawRate) && rawRate > 0 ? Math.min(LIMITS.maxRate, rawRate) : 1;

  return {
    id: sanitizeId(obj.id),
    sponsorName,
    contact: sanitizePlainText(
      typeof obj.contact === 'string' ? obj.contact : '',
      LIMITS.contact
    ),
    mode,
    rate,
    collected: Boolean(obj.collected),
  };
}

function sanitizeStudent(raw: unknown): StudentProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawTeam = sanitizePlainText(
    typeof obj.teamName === 'string' ? obj.teamName.trim() : '',
    LIMITS.teamName
  );
  const rawGoal = Number(obj.dailyGoalMinutes);
  const dailyGoalMinutes = Number.isFinite(rawGoal)
    ? Math.min(LIMITS.maxDailyGoal, Math.max(LIMITS.minDailyGoal, Math.round(rawGoal)))
    : 30;

  const activities = Array.isArray(obj.activities)
    ? obj.activities
        .slice(0, 200)
        .map(sanitizeActivity)
        .filter((a): a is ActivityEntry => a !== null)
    : [];

  const pledges = Array.isArray(obj.pledges)
    ? obj.pledges
        .slice(0, 100)
        .map(sanitizePledge)
        .filter((p): p is PledgeEntry => p !== null)
    : [];

  return {
    id: sanitizeId(obj.id),
    studentName: sanitizePlainText(
      typeof obj.studentName === 'string' ? obj.studentName : '',
      LIMITS.studentName
    ),
    teamName: rawTeam || ATAA_TEAMS[0],
    dailyGoalMinutes,
    singlePaymentBonus: Boolean(obj.singlePaymentBonus),
    parentSignature: sanitizePlainText(
      typeof obj.parentSignature === 'string' ? obj.parentSignature : '',
      LIMITS.parentSignature
    ),
    activities,
    pledges,
    paymentConfirmed: Boolean(obj.paymentConfirmed),
    emailSent: Boolean(obj.emailSent),
  };
}

export function loadParentAccount(): ParentAccount {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = parseImportedAccount(rawV2);
      if (parsed) return parsed;
    }

    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Record<string, unknown>;
      const profileObj =
        parsed.profile && typeof parsed.profile === 'object'
          ? (parsed.profile as Record<string, unknown>)
          : {};
      const migratedStudent = sanitizeStudent({
        ...profileObj,
        activities: parsed.activities,
        pledges: parsed.pledges,
      });
      return {
        parentName: '',
        parentEmail: '',
        defaultInitials: '',
        parentSignature: migratedStudent.parentSignature,
        activeStudentId: migratedStudent.id,
        students: [migratedStudent],
      };
    }
  } catch {
    // Ignore malformed storage and start fresh
  }

  return createDefaultAccount();
}

export function saveParentAccount(account: ParentAccount): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  } catch {
    // Storage quota or private browsing restriction
  }
}

export function clearLocalParentAccount(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage restriction
  }
}

export function hasMeaningfulData(account: ParentAccount): boolean {
  if (account.students.length > 1) return true;
  if (account.parentName.trim() || account.parentEmail.trim()) return true;
  return account.students.some(
    (s) => s.studentName.trim().length > 0 || s.activities.length > 0 || s.pledges.length > 0
  );
}

export function parseImportedAccount(jsonText: string): ParentAccount | null {
  try {
    // Reject oversized backup payloads (> 2MB)
    if (jsonText.length > 2 * 1024 * 1024) return null;

    // Strip __proto__ / constructor keys during parse to prevent prototype pollution
    const parsed = JSON.parse(jsonText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    }) as Record<string, unknown> | null;

    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.students) || parsed.students.length === 0) {
      return null;
    }

    const students = parsed.students.slice(0, 20).map(sanitizeStudent);
    const rawActiveId = typeof parsed.activeStudentId === 'string' ? parsed.activeStudentId : '';
    const activeStudentId = students.some((s) => s.id === rawActiveId)
      ? rawActiveId
      : students[0].id;

    return {
      parentName: sanitizePlainText(
        typeof parsed.parentName === 'string' ? parsed.parentName : '',
        LIMITS.parentName
      ),
      parentEmail: sanitizePlainText(
        typeof parsed.parentEmail === 'string' ? parsed.parentEmail : '',
        LIMITS.parentEmail
      ),
      defaultInitials: sanitizePlainText(
        typeof parsed.defaultInitials === 'string' ? parsed.defaultInitials.toUpperCase() : '',
        LIMITS.defaultInitials
      ),
      parentSignature: sanitizePlainText(
        typeof parsed.parentSignature === 'string' ? parsed.parentSignature : '',
        LIMITS.parentSignature
      ),
      activeStudentId,
      students,
    };
  } catch {
    return null;
  }
}

export function isTourDismissed(): boolean {
  try {
    return localStorage.getItem(TOUR_DISMISSED_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markTourDismissed(): void {
  try {
    localStorage.setItem(TOUR_DISMISSED_KEY, 'true');
  } catch {
    // Ignore storage restriction
  }
}
