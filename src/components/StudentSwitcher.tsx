import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Users } from 'lucide-react';
import { StudentProfile } from '../types';
import { computeTotals } from '../utils/nerdathon';

interface StudentSwitcherProps {
  students: StudentProfile[];
  activeStudentId: string;
  onSelectStudent: (id: string) => void;
  onOpenAddModal: () => void;
  onManageFamily: () => void;
}

export function StudentSwitcher({
  students,
  activeStudentId,
  onSelectStudent,
  onOpenAddModal,
  onManageFamily,
}: StudentSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeStudent = students.find((s) => s.id === activeStudentId) ?? students[0];
  const activeIndex = students.findIndex((s) => s.id === activeStudent?.id);
  const activeDisplayName =
    activeStudent?.studentName.trim() || `Student ${activeIndex >= 0 ? activeIndex + 1 : 1}`;

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <div ref={containerRef} data-tour="student-switcher" className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch active student profile"
        className="flex items-center gap-2.5 h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0"
      >
        <span className="max-w-[160px] truncate">{activeDisplayName}</span>
        {students.length > 1 && (
          <span className="text-xs font-mono tabular-nums text-slate-500">
            ({students.length})
          </span>
        )}
        <ChevronDown
          className={`w-4 h-4 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Student profiles"
          className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-50"
        >
          <div className="px-3.5 py-2 border-b border-slate-100">
            <div className="text-xs font-medium text-slate-500">
              Switch student profile
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto py-1">
            {students.map((student, idx) => {
              const isSelected = student.id === activeStudent?.id;
              const totals = computeTotals(
                student.activities,
                student.pledges,
                student.singlePaymentBonus
              );
              const label = student.studentName.trim() || `Student ${idx + 1} (Unnamed)`;
              return (
                <button
                  key={student.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectStudent(student.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        isSelected ? 'text-blue-700' : 'text-slate-900'
                      }`}
                    >
                      {label}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {student.teamName}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                      {totals.totalMinutes} min · {totals.ballots}{' '}
                      {totals.ballots === 1 ? 'ballot' : 'ballots'} · $
                      {totals.totalRaised.toFixed(0)}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />}
                </button>
              );
            })}
          </div>

          <div className="border-t border-slate-100 pt-1 px-1.5 pb-0.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAddModal();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium text-blue-700 hover:bg-blue-50 transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Add another student
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onManageFamily();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            >
              <Users className="w-4 h-4 shrink-0" />
              Manage family account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
