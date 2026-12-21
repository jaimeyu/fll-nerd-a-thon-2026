import React from 'react';
import { ComputedTotals, ParentAccount, StudentProfile } from '../types';
import {
  formatCurrency,
  FUNDRAISING_EMAIL,
  getWeeklyBreakdown,
  PAYMENT_EMAIL,
  pledgeAmount,
  SUBMISSION_DEADLINE,
} from '../utils/nerdathon';

interface PrintSheetProps {
  account: ParentAccount;
  student: StudentProfile;
  studentLabel: string;
  totals: ComputedTotals;
}

export function PrintSheet({ account, student, studentLabel, totals }: PrintSheetProps) {
  const weekly = getWeeklyBreakdown(student.activities);
  const sortedActivities = [...student.activities].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="hidden print-only p-4 text-slate-900 space-y-6">
      <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
        <div>
          <h1 className="text-xl font-bold">FLL New Year&apos;s Nerd-a-Thon Official Log Sheet</h1>
          <p className="text-xs text-slate-600 mt-1">
            Event Window: Dec 27, 2026 – Jan 15, 2027 · Submission Deadline: {SUBMISSION_DEADLINE}
          </p>
        </div>
        <div className="text-right text-xs font-mono">
          <div>Payment: {PAYMENT_EMAIL}</div>
          <div>Forms: {FUNDRAISING_EMAIL}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm border border-slate-300 p-4">
        <div>
          <span className="text-slate-500">Student:</span>{' '}
          <strong>{studentLabel}</strong>
        </div>
        <div>
          <span className="text-slate-500">Team:</span>{' '}
          <strong>{student.teamName}</strong>
        </div>
        <div>
          <span className="text-slate-500">Parent / Guardian:</span>{' '}
          <strong>{account.parentName || '_______________________'}</strong>
        </div>
        <div>
          <span className="text-slate-500">Parent Email:</span>{' '}
          <strong>{account.parentEmail || '_______________________'}</strong>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 text-center border border-slate-300 p-3">
        <div>
          <div className="text-xs text-slate-500">Verified Minutes</div>
          <div className="text-lg font-bold font-mono">{totals.totalMinutes}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Prize Ballots</div>
          <div className="text-lg font-bold font-mono">{totals.ballots}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Total Pledged</div>
          <div className="text-lg font-bold font-mono">{formatCurrency(totals.totalRaised)}</div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Single-Payment Bonus</div>
          <div className="text-lg font-bold">{student.singlePaymentBonus ? 'Yes (+1)' : 'No'}</div>
        </div>
      </div>

      <div>
        <h2 className="text-sm font-bold mb-2">Weekly Summary</h2>
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-2 text-left">Week</th>
              <th className="border border-slate-300 p-2 text-right">Sessions</th>
              <th className="border border-slate-300 p-2 text-right">Minutes</th>
            </tr>
          </thead>
          <tbody>
            {weekly.map((w) => (
              <tr key={w.week}>
                <td className="border border-slate-300 p-2">{w.week}</td>
                <td className="border border-slate-300 p-2 text-right font-mono">{w.count}</td>
                <td className="border border-slate-300 p-2 text-right font-mono font-semibold">
                  {w.minutes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-sm font-bold mb-2">
          Verified Non-Meeting Activity Log ({sortedActivities.length} entries)
        </h2>
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-1.5 text-left">Date</th>
              <th className="border border-slate-300 p-1.5 text-left">Category</th>
              <th className="border border-slate-300 p-1.5 text-left">Activity Notes</th>
              <th className="border border-slate-300 p-1.5 text-right">Min</th>
              <th className="border border-slate-300 p-1.5 text-center">Initials</th>
            </tr>
          </thead>
          <tbody>
            {sortedActivities.map((a) => (
              <tr key={a.id}>
                <td className="border border-slate-300 p-1.5 font-mono whitespace-nowrap">
                  {a.date}
                </td>
                <td className="border border-slate-300 p-1.5 whitespace-nowrap">{a.category}</td>
                <td className="border border-slate-300 p-1.5">{a.description}</td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">{a.minutes}</td>
                <td className="border border-slate-300 p-1.5 text-center font-mono">
                  {a.parentInitials}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h2 className="text-sm font-bold mb-2">Sponsor Pledges ({student.pledges.length})</h2>
        <table className="w-full text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 p-1.5 text-left">Sponsor</th>
              <th className="border border-slate-300 p-1.5 text-left">Contact</th>
              <th className="border border-slate-300 p-1.5 text-left">Terms</th>
              <th className="border border-slate-300 p-1.5 text-right">Amount</th>
              <th className="border border-slate-300 p-1.5 text-center">Paid</th>
            </tr>
          </thead>
          <tbody>
            {student.pledges.map((p) => (
              <tr key={p.id}>
                <td className="border border-slate-300 p-1.5">{p.sponsorName}</td>
                <td className="border border-slate-300 p-1.5">{p.contact}</td>
                <td className="border border-slate-300 p-1.5 font-mono">
                  {p.mode === 'flat' ? `Flat ${formatCurrency(p.rate)}` : `$${p.rate.toFixed(2)}/min`}
                </td>
                <td className="border border-slate-300 p-1.5 text-right font-mono">
                  {formatCurrency(pledgeAmount(p, totals.totalMinutes))}
                </td>
                <td className="border border-slate-300 p-1.5 text-center">
                  {p.collected ? 'Yes' : 'No'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pt-4 border-t border-slate-300 text-xs flex justify-between items-end">
        <div>
          I certify that all logged minutes occurred outside scheduled FLL robotics meetings.
          <div className="mt-4">
            Parent Signature:{' '}
            <strong>
              {student.parentSignature || account.parentSignature || '______________________________'}
            </strong>
          </div>
        </div>
        <div className="font-mono">Printed: {new Date().toLocaleDateString()}</div>
      </div>
    </div>
  );
}
