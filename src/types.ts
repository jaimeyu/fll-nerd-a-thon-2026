export type Category = 'CODE IT' | 'BUILD IT' | 'SOLVE IT' | 'INVENT IT' | 'LEARN IT';

export interface ActivityEntry {
  id: string;
  date: string; // YYYY-MM-DD within 2026-12-27 .. 2027-01-15
  category: Category;
  description: string;
  minutes: number;
  parentInitials: string;
  nonMeetingConfirmed: boolean;
}

export interface PledgeEntry {
  id: string;
  sponsorName: string;
  contact: string;
  mode: 'flat' | 'per_min';
  rate: number;
  collected: boolean;
}

export interface StudentProfile {
  id: string;
  studentName: string;
  teamName: string; // Default: "Team #76265 - LEGO Legends"
  dailyGoalMinutes: number;
  singlePaymentBonus: boolean;
  parentSignature: string;
  activities: ActivityEntry[];
  pledges: PledgeEntry[];
  paymentConfirmed?: boolean;
  emailSent?: boolean;
}

export interface ParentAccount {
  parentName: string;
  parentEmail: string;
  defaultInitials: string;
  parentSignature: string;
  activeStudentId: string;
  students: StudentProfile[];
}

export interface ComputedTotals {
  totalMinutes: number;
  unverifiedMinutes: number;
  baseBallots: number;
  bonusBallots: number;
  ballots: number;
  minutesToNextBallot: number;
  totalRaised: number;
  collectedTotal: number;
  remainingTotal: number;
  goalPercent: number;
}
