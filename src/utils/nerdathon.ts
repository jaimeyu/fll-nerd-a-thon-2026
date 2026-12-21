import { ActivityEntry, Category, ComputedTotals, PledgeEntry, StudentProfile } from '../types';

export const GOAL_PER_STUDENT = 200;
export const START_DATE = '2026-12-27';
export const END_DATE = '2027-01-15';
export const SUBMISSION_DEADLINE = 'January 17, 2027 at 11:59 PM';
export const PAYMENT_EMAIL = 'payment@ataarobotics.ca';
export const FUNDRAISING_EMAIL = 'fundraising@ataarobotics.ca';

// Schema limits synchronized verbatim with firebase-blueprint.json and firestore.rules
export const LIMITS = {
  parentName: 100,
  parentEmail: 160,
  defaultInitials: 8,
  parentSignature: 120,
  studentName: 100,
  teamName: 120,
  description: 240,
  sponsorName: 100,
  contact: 140,
  minDailyGoal: 5,
  maxDailyGoal: 240,
  minMinutes: 1,
  maxMinutes: 720,
  maxRate: 100000,
} as const;

export const CATEGORIES: Category[] = [
  'CODE IT',
  'BUILD IT',
  'SOLVE IT',
  'INVENT IT',
  'LEARN IT',
];

export interface CategoryGuide {
  summary: string;
  examples: string[];
}

export const CATEGORY_GUIDES: Record<Category, CategoryGuide> = {
  'CODE IT': {
    summary: 'Any coding, game design, or digital logic—not just robotics.',
    examples: [
      'Scratch game or animation',
      'Hour of Code or Python lesson',
      'Minecraft Redstone or MakeCode',
      'LEGO Spike Prime programming',
    ],
  },
  'BUILD IT': {
    summary: 'Hands-on holiday crafting, building, cooking, or tinkering.',
    examples: [
      'Holiday arts & crafts or origami',
      'Gingerbread house or baking from scratch',
      'LEGO set or cardboard fort build',
      'Model kit, knitting, or woodworking',
    ],
  },
  'SOLVE IT': {
    summary: 'Brain teasers, strategy games, math challenges, and puzzles.',
    examples: [
      'Chess or checkers match',
      'Sudoku, KenKen, or logic riddles',
      'Jigsaw puzzle or Rubik’s Cube',
      'Strategy board game or math puzzles',
    ],
  },
  'INVENT IT': {
    summary: 'Creative designing, sketching, storytelling, or inventing something new.',
    examples: [
      'Designed a board game or card game',
      'Drew comic book or blueprint sketch',
      'Upcycled craft or cardboard gadget',
      '3D design in Tinkercad or Innovation idea',
    ],
  },
  'LEARN IT': {
    summary: 'Curiosity, reading, exploring science, nature, music, or new skills.',
    examples: [
      'Read a book, comic, or STEM magazine',
      'Kitchen science experiment',
      'Science museum, library, or nature walk',
      'Documentary, trivia, or practicing music',
    ],
  },
};

export const ATAA_TEAMS = [
  'Team #76265 - LEGO Legends',
  'ATAA Robotics Team 2',
  'ATAA Robotics Team 3',
  'ATAA Robotics Team 4',
  'ATAA Robotics Team 5',
];

export type WeekBucketLabel =
  | 'Week 1 (Dec 27–Jan 2)'
  | 'Week 2 (Jan 3–9)'
  | 'Week 3 (Jan 10–15)'
  | 'Outside Window';

export const ORDERED_WEEKS: WeekBucketLabel[] = [
  'Week 1 (Dec 27–Jan 2)',
  'Week 2 (Jan 3–9)',
  'Week 3 (Jan 10–15)',
];

export function sanitizePlainText(value: string, maxLength: number): string {
  // Strip ASCII control characters (except standard spaces) and clamp length
  return value.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLength);
}

export function computeTotals(
  activities: ActivityEntry[],
  pledges: PledgeEntry[],
  singlePaymentBonus: boolean
): ComputedTotals {
  const totalMinutes = activities
    .filter((a) => a.nonMeetingConfirmed && a.date >= START_DATE && a.date <= END_DATE)
    .reduce((sum, a) => sum + Math.max(0, Number(a.minutes) || 0), 0);

  const unverifiedMinutes = activities
    .filter((a) => !a.nonMeetingConfirmed || a.date < START_DATE || a.date > END_DATE)
    .reduce((sum, a) => sum + Math.max(0, Number(a.minutes) || 0), 0);

  const baseBallots = Math.floor(totalMinutes / 100);
  const bonusBallots = singlePaymentBonus ? 1 : 0;
  const ballots = baseBallots + bonusBallots;
  const minutesToNextBallot = 100 - (totalMinutes % 100);

  const totalRaised = pledges.reduce((sum, p) => {
    const rate = Math.max(0, Number(p.rate) || 0);
    const amount = p.mode === 'flat' ? rate : rate * totalMinutes;
    return sum + amount;
  }, 0);

  const collectedTotal = pledges
    .filter((p) => p.collected)
    .reduce((sum, p) => {
      const rate = Math.max(0, Number(p.rate) || 0);
      const amount = p.mode === 'flat' ? rate : rate * totalMinutes;
      return sum + amount;
    }, 0);

  const remainingTotal = Math.max(0, totalRaised - collectedTotal);
  const goalPercent = Math.min(100, Math.round((totalRaised / GOAL_PER_STUDENT) * 100));

  return {
    totalMinutes,
    unverifiedMinutes,
    baseBallots,
    bonusBallots,
    ballots,
    minutesToNextBallot,
    totalRaised,
    collectedTotal,
    remainingTotal,
    goalPercent,
  };
}

export function pledgeAmount(pledge: PledgeEntry, totalMinutes: number): number {
  const rate = Math.max(0, Number(pledge.rate) || 0);
  return pledge.mode === 'flat' ? rate : rate * totalMinutes;
}

export function weekBucket(dateStr: string): WeekBucketLabel {
  if (dateStr >= '2026-12-27' && dateStr <= '2027-01-02') return 'Week 1 (Dec 27–Jan 2)';
  if (dateStr >= '2027-01-03' && dateStr <= '2027-01-09') return 'Week 2 (Jan 3–9)';
  if (dateStr >= '2027-01-10' && dateStr <= '2027-01-15') return 'Week 3 (Jan 10–15)';
  return 'Outside Window';
}

export function getWeeklyBreakdown(activities: ActivityEntry[]): Array<{
  week: WeekBucketLabel;
  minutes: number;
  count: number;
}> {
  const map = new Map<WeekBucketLabel, { minutes: number; count: number }>();
  for (const w of ORDERED_WEEKS) {
    map.set(w, { minutes: 0, count: 0 });
  }

  for (const a of activities) {
    if (!a.nonMeetingConfirmed) continue;
    const bucket = weekBucket(a.date);
    const current = map.get(bucket) ?? { minutes: 0, count: 0 };
    map.set(bucket, {
      minutes: current.minutes + Math.max(0, Number(a.minutes) || 0),
      count: current.count + 1,
    });
  }

  return Array.from(map.entries()).map(([week, data]) => ({
    week,
    minutes: data.minutes,
    count: data.count,
  }));
}

export function getCategoryBreakdown(activities: ActivityEntry[]): Array<{
  category: Category;
  minutes: number;
  count: number;
}> {
  const map = new Map<Category, { minutes: number; count: number }>();
  for (const c of CATEGORIES) {
    map.set(c, { minutes: 0, count: 0 });
  }

  for (const a of activities) {
    if (!a.nonMeetingConfirmed || a.date < START_DATE || a.date > END_DATE) continue;
    const current = map.get(a.category) ?? { minutes: 0, count: 0 };
    map.set(a.category, {
      minutes: current.minutes + Math.max(0, Number(a.minutes) || 0),
      count: current.count + 1,
    });
  }

  return CATEGORIES.map((category) => {
    const data = map.get(category) ?? { minutes: 0, count: 0 };
    return { category, minutes: data.minutes, count: data.count };
  });
}

export function getDefaultActivityDate(): string {
  const now = new Date();
  const iso = now.toISOString().slice(0, 10);
  if (iso >= START_DATE && iso <= END_DATE) return iso;
  return START_DATE;
}

export function createBlankStudent(overrides: Partial<StudentProfile> = {}): StudentProfile {
  return {
    id: crypto.randomUUID(),
    studentName: overrides.studentName ?? '',
    teamName: overrides.teamName ?? ATAA_TEAMS[0],
    dailyGoalMinutes: overrides.dailyGoalMinutes ?? 30,
    singlePaymentBonus: overrides.singlePaymentBonus ?? false,
    parentSignature: overrides.parentSignature ?? '',
    activities: overrides.activities ?? [],
    pledges: overrides.pledges ?? [],
    paymentConfirmed: overrides.paymentConfirmed ?? false,
    emailSent: overrides.emailSent ?? false,
  };
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
