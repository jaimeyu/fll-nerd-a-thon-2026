import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ATAA_TEAMS } from '../utils/nerdathon';

interface AddStudentModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (studentName: string, teamName: string, dailyGoalMinutes: number) => void;
}

export function AddStudentModal({ open, onClose, onAdd }: AddStudentModalProps) {
  const [studentName, setStudentName] = useState('');
  const [selectedTeam, setSelectedTeam] = useState(ATAA_TEAMS[0]);
  const [customTeam, setCustomTeam] = useState('');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(30);

  if (!open) return null;

  const isCustom = selectedTeam === '__CUSTOM__';

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const resolvedTeam = isCustom ? customTeam.trim() || ATAA_TEAMS[0] : selectedTeam;
    onAdd(studentName.trim(), resolvedTeam, Math.max(5, Number(dailyGoalMinutes) || 30));
    setStudentName('');
    setSelectedTeam(ATAA_TEAMS[0]);
    setCustomTeam('');
    setDailyGoalMinutes(30);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-student-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="add-student-title" className="text-base font-semibold text-slate-900">
            Add Student Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="new-student-name"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Student full name
            </label>
            <input
              id="new-student-name"
              type="text"
              autoFocus
              required
              placeholder="e.g. Lucas Chen"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-student-team"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              ATAA FLL team
            </label>
            <select
              id="new-student-team"
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {ATAA_TEAMS.map((team) => (
                <option key={team} value={team}>
                  {team}
                </option>
              ))}
              <option value="__CUSTOM__">Other / Custom team name...</option>
            </select>
          </div>

          {isCustom && (
            <div>
              <label
                htmlFor="new-student-custom-team"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Custom team name
              </label>
              <input
                id="new-student-custom-team"
                type="text"
                placeholder="e.g. Team #76266 - Circuit Breakers"
                value={customTeam}
                onChange={(e) => setCustomTeam(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="new-student-goal"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Daily minute goal
            </label>
            <input
              id="new-student-goal"
              type="number"
              min={5}
              max={240}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800"
            >
              Create Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
