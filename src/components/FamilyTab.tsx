import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { ParentAccount } from '../types';
import { computeTotals, formatCurrency } from '../utils/nerdathon';

interface FamilyTabProps {
  account: ParentAccount;
  onUpdateAccount: (patch: Partial<ParentAccount>) => void;
  onSelectStudent: (studentId: string) => void;
  onOpenAddModal: () => void;
  onDeleteStudent: (studentId: string) => void;
}

export function FamilyTab({
  account,
  onUpdateAccount,
  onSelectStudent,
  onOpenAddModal,
  onDeleteStudent,
}: FamilyTabProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const studentSummaries = account.students.map((student, idx) => ({
    student,
    label: student.studentName.trim() || `Student ${idx + 1} (Unnamed)`,
    totals: computeTotals(student.activities, student.pledges, student.singlePaymentBonus),
  }));

  const combinedMinutes = studentSummaries.reduce((sum, s) => sum + s.totals.totalMinutes, 0);
  const combinedBallots = studentSummaries.reduce((sum, s) => sum + s.totals.ballots, 0);
  const combinedRaised = studentSummaries.reduce((sum, s) => sum + s.totals.totalRaised, 0);
  const combinedCollected = studentSummaries.reduce((sum, s) => sum + s.totals.collectedTotal, 0);

  return (
    <div className="space-y-6">
      {/* Combined Family KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Linked students</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {account.students.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Under one parent email</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Family verified minutes</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {combinedMinutes}
          </div>
          <div className="mt-1 text-xs text-slate-500">Combined across all kids</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total prize ballots</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {combinedBallots}
          </div>
          <div className="mt-1 text-xs text-slate-500">Includes single-payment bonuses</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Combined e-Transfer total</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(combinedRaised)}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
            {formatCurrency(combinedCollected)} collected
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Parent Account Details */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Parent Account</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Shared across all children linked to this account for exports, print sheets, and
              sheet syncs.
            </p>
          </div>

          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="parent-name"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Parent / guardian full name
              </label>
              <input
                id="parent-name"
                type="text"
                placeholder="e.g. Jaime Yu"
                value={account.parentName}
                onChange={(e) => onUpdateAccount({ parentName: e.target.value })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="parent-email"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Parent email address
              </label>
              <input
                id="parent-email"
                type="email"
                placeholder="parent@example.com"
                value={account.parentEmail}
                onChange={(e) => onUpdateAccount({ parentEmail: e.target.value })}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="default-initials"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Default initials
                </label>
                <input
                  id="default-initials"
                  type="text"
                  maxLength={6}
                  placeholder="e.g. JY"
                  value={account.defaultInitials}
                  onChange={(e) =>
                    onUpdateAccount({ defaultInitials: e.target.value.toUpperCase() })
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="account-signature"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Default signature
                </label>
                <input
                  id="account-signature"
                  type="text"
                  placeholder="Parent name"
                  value={account.parentSignature}
                  onChange={(e) => onUpdateAccount({ parentSignature: e.target.value })}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Linked Student Profiles Roster */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Student Profiles</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Switch between kids or add siblings participating in ATAA FLL teams.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Student
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {studentSummaries.map(({ student, label, totals }) => {
              const isActive = student.id === account.activeStudentId;
              const isConfirming = confirmDeleteId === student.id;
              return (
                <div
                  key={student.id}
                  className={`px-6 py-4 flex flex-wrap items-center justify-between gap-4 ${
                    isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{label}</span>
                      {isActive && (
                        <span className="text-xs font-medium text-blue-700">· Active</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{student.teamName}</div>
                    <div className="text-xs font-mono tabular-nums text-slate-600">
                      {totals.totalMinutes} min · {totals.ballots}{' '}
                      {totals.ballots === 1 ? 'ballot' : 'ballots'} ·{' '}
                      {formatCurrency(totals.totalRaised)} pledged
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSelectStudent(student.id)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        Log Activities
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {account.students.length > 1 &&
                      (isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteStudent(student.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-9 px-3 rounded-lg bg-red-600 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(student.id)}
                          aria-label={`Remove ${label}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
