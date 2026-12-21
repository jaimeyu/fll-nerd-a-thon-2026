import { ParentAccount, StudentProfile } from '../types';
import { computeTotals, pledgeAmount, weekBucket } from './nerdathon';

// Neutralize CSV formula injection (=, +, -, @, tab, CR) when files are opened in Excel or Sheets
function escapeCsvCell(value: string | number | boolean): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

export function downloadCsv(filename: string, rows: Array<Array<string | number | boolean>>): void {
  const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugifyName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'student'
  );
}

export function exportStudentActivitiesCsv(account: ParentAccount, student: StudentProfile): void {
  const rows: Array<Array<string | number | boolean>> = [
    [
      'Parent Email',
      'Student',
      'Team',
      'Date',
      'Week',
      'Category',
      'Minutes',
      'Non-Meeting Confirmed',
      'Parent Initials',
      'Description',
    ],
    ...student.activities.map((a) => [
      account.parentEmail,
      student.studentName || 'Unnamed Student',
      student.teamName,
      a.date,
      weekBucket(a.date),
      a.category,
      a.minutes,
      a.nonMeetingConfirmed ? 'Yes' : 'No',
      a.parentInitials,
      a.description,
    ]),
  ];
  downloadCsv(`nerdathon-activities-${slugifyName(student.studentName)}.csv`, rows);
}

export function exportStudentPledgesCsv(account: ParentAccount, student: StudentProfile): void {
  const totals = computeTotals(student.activities, student.pledges, student.singlePaymentBonus);
  const rows: Array<Array<string | number | boolean>> = [
    [
      'Parent Email',
      'Student',
      'Team',
      'Sponsor Name',
      'Contact',
      'Pledge Type',
      'Rate ($)',
      'Total Verified Minutes',
      'Calculated Amount ($)',
      'Collected',
    ],
    ...student.pledges.map((p) => [
      account.parentEmail,
      student.studentName || 'Unnamed Student',
      student.teamName,
      p.sponsorName,
      p.contact,
      p.mode === 'flat' ? 'Flat Donation' : 'Per Minute',
      p.rate.toFixed(2),
      totals.totalMinutes,
      pledgeAmount(p, totals.totalMinutes).toFixed(2),
      p.collected ? 'Yes' : 'No',
    ]),
  ];
  downloadCsv(`nerdathon-pledges-${slugifyName(student.studentName)}.csv`, rows);
}

export function exportFamilySummaryCsv(account: ParentAccount): void {
  const rows: Array<Array<string | number | boolean>> = [
    [
      'Parent Name',
      'Parent Email',
      'Student',
      'Team',
      'Verified Minutes',
      'Base Ballots',
      'Single Payment Bonus',
      'Total Ballots',
      'Total Pledged ($)',
      'Collected ($)',
      'Remaining ($)',
      'Parent Signature',
    ],
    ...account.students.map((student) => {
      const totals = computeTotals(student.activities, student.pledges, student.singlePaymentBonus);
      return [
        account.parentName,
        account.parentEmail,
        student.studentName || 'Unnamed Student',
        student.teamName,
        totals.totalMinutes,
        totals.baseBallots,
        student.singlePaymentBonus ? 'Yes (+1)' : 'No',
        totals.ballots,
        totals.totalRaised.toFixed(2),
        totals.collectedTotal.toFixed(2),
        totals.remainingTotal.toFixed(2),
        student.parentSignature || account.parentSignature,
      ];
    }),
  ];
  downloadCsv('nerdathon-family-summary.csv', rows);
}

export function exportFamilyBackupJson(account: ParentAccount): void {
  const json = JSON.stringify(account, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nerdathon-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
