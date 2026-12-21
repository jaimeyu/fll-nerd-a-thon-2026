import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ComputedTotals, PledgeEntry, StudentProfile } from '../types';
import { formatCurrency, GOAL_PER_STUDENT, pledgeAmount } from '../utils/nerdathon';

interface PledgesTabProps {
  student: StudentProfile;
  studentLabel: string;
  totals: ComputedTotals;
  onAddPledge: (pledge: Omit<PledgeEntry, 'id'>) => void;
  onToggleCollected: (pledgeId: string) => void;
  onDeletePledge: (pledgeId: string) => void;
  onUpdateStudent: (patch: Partial<StudentProfile>) => void;
}

export function PledgesTab({
  student,
  studentLabel,
  totals,
  onAddPledge,
  onToggleCollected,
  onDeletePledge,
  onUpdateStudent,
}: PledgesTabProps) {
  const [sponsorName, setSponsorName] = useState('');
  const [contact, setContact] = useState('');
  const [mode, setMode] = useState<'flat' | 'per_min'>('flat');
  const [rate, setRate] = useState<string>('25');
  const [error, setError] = useState('');

  const numericRate = Number(rate) || 0;
  const previewAmount = mode === 'flat' ? numericRate : numericRate * totals.totalMinutes;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!sponsorName.trim()) {
      setError('Enter the sponsor name.');
      return;
    }
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setError('Enter a valid pledge amount greater than $0.');
      return;
    }

    onAddPledge({
      sponsorName: sponsorName.trim(),
      contact: contact.trim(),
      mode,
      rate: numericRate,
      collected: false,
    });
    setSponsorName('');
    setContact('');
    setRate(mode === 'flat' ? '25' : '0.10');
  }

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total pledged</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(totals.totalRaised)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Target: {formatCurrency(GOAL_PER_STUDENT)} per student ({totals.goalPercent}%)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Collected so far</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatCurrency(totals.collectedTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {student.pledges.filter((p) => p.collected).length} of {student.pledges.length}{' '}
            sponsors paid
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Remaining to collect</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {formatCurrency(totals.remainingTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Based on {totals.totalMinutes} verified min
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Sponsor Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Add Sponsor Pledge</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sponsoring <strong className="text-slate-800">{studentLabel}</strong>
            </p>
          </div>

          <div>
            <label
              htmlFor="sponsor-name"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Sponsor name
            </label>
            <input
              id="sponsor-name"
              type="text"
              placeholder="e.g. Grandma Lin or Uncle David"
              value={sponsorName}
              onChange={(e) => setSponsorName(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label
              htmlFor="sponsor-contact"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Email or phone (optional)
            </label>
            <input
              id="sponsor-contact"
              type="text"
              placeholder="For sending final total after Jan 15"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600">Pledge type</label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('flat');
                  setRate('25');
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'flat'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Flat Donation ($)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('per_min');
                  setRate('0.10');
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'per_min'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Per Minute ($/min)
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="pledge-rate"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              {mode === 'flat' ? 'Donation amount (CAD)' : 'Rate per verified minute (CAD)'}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500">
                $
              </span>
              <input
                id="pledge-rate"
                type="number"
                step={mode === 'flat' ? '1' : '0.01'}
                min={0.01}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white pl-7 pr-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>
            <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-500">
              Current value: {formatCurrency(Math.max(0, previewAmount))}
              {mode === 'per_min' ? ` (${totals.totalMinutes} min × $${numericRate.toFixed(2)})` : ''}
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Pledge
          </button>

          <div className="pt-3 border-t border-slate-100">
            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={student.singlePaymentBonus}
                onChange={(e) =>
                  onUpdateStudent({ singlePaymentBonus: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>
                <strong className="text-slate-800">Single-payment +1 bonus ballot:</strong>{' '}
                Collect pledges from family/friends and send one combined e-Transfer to earn an
                extra prize ballot.
              </span>
            </label>
          </div>
        </form>

        {/* Pledges Table */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Sponsor List</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {student.pledges.length}{' '}
              {student.pledges.length === 1 ? 'sponsor' : 'sponsors'}
            </span>
          </div>

          {student.pledges.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No sponsors added for {studentLabel} yet.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Add flat donations or per-minute pledges on the left. Per-minute totals update
                automatically as new minutes are logged.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Sponsor</th>
                    <th className="py-3 px-4">Terms</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-center">Collected</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {student.pledges.map((pledge) => {
                    const amount = pledgeAmount(pledge, totals.totalMinutes);
                    return (
                      <tr key={pledge.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {pledge.sponsorName}
                          </div>
                          {pledge.contact && (
                            <div className="text-xs text-slate-500">{pledge.contact}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                          {pledge.mode === 'flat'
                            ? `Flat ${formatCurrency(pledge.rate)}`
                            : `$${pledge.rate.toFixed(2)}/min`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          {formatCurrency(amount)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pledge.collected}
                              onChange={() => onToggleCollected(pledge.id)}
                              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                            />
                            <span className={pledge.collected ? 'text-emerald-700 font-medium' : ''}>
                              {pledge.collected ? 'Paid' : 'Pending'}
                            </span>
                          </label>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeletePledge(pledge.id)}
                            aria-label={`Remove sponsor ${pledge.sponsorName}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
