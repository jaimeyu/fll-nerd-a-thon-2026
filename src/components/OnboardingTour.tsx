import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export interface TourStep {
  id: string;
  target: string; // matches [data-tour="..."]
  tab: 'activities' | 'pledges' | 'submit' | 'family';
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'switcher',
    target: 'student-switcher',
    tab: 'activities',
    title: 'Switch kids or add siblings',
    body: 'Use this dropdown to switch between children under one parent account or click "Add another student" so each child keeps their own minutes, ballots, and pledges.',
  },
  {
    id: 'categories',
    target: 'category-selector',
    tab: 'activities',
    title: 'Not just robotics — holiday fun counts too',
    body: 'Pick any of the 5 categories and tap an example idea to pre-fill notes. Holiday arts & crafts (Build It), Sudoku and chess (Solve It), reading (Learn It), and coding all count outside scheduled FLL meetings.',
  },
  {
    id: 'pledges',
    target: 'nav-pledges',
    tab: 'activities',
    title: 'Track flat and per-minute pledges',
    body: 'Open Pledges to record family and friend sponsors. Per-minute amounts update automatically as your child logs more minutes, and a single combined payment adds +1 bonus ballot.',
  },
  {
    id: 'backup',
    target: 'backup-restore',
    tab: 'submit',
    title: 'Auto-save & backups without logging in',
    body: 'Everything auto-saves privately inside this browser — no account required. Use Download Backup and Restore Backup here to move your family log between a phone and computer without signing in.',
  },
  {
    id: 'cloud',
    target: 'cloud-sync',
    tab: 'submit',
    title: 'Optional personal cloud sync',
    body: 'If you prefer automatic syncing across devices, you can optionally sign in with Google here. Your data stays strictly private to your own account and is never shared centrally.',
  },
];

interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
  onSwitchTab: (tab: 'activities' | 'pledges' | 'submit' | 'family') => void;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingTour({ open, onClose, onSwitchTab }: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<HighlightRect | null>(null);

  const step = TOUR_STEPS[stepIndex];

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      return;
    }
    onSwitchTab(step.tab);
  }, [open, step.tab, onSwitchTab]);

  useEffect(() => {
    if (!open) return;

    function measure() {
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      const box = el.getBoundingClientRect();
      // Skip hidden elements (e.g., desktop nav on mobile viewport)
      if (box.width === 0 || box.height === 0) {
        setRect(null);
        return;
      }
      setRect({
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
      });
    }

    // Allow tab render to settle before scrolling and measuring
    const timer = window.setTimeout(() => {
      const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
      if (el) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.height > 0) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }
      window.setTimeout(measure, 180);
    }, 60);

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, step.target, onClose]);

  if (!open) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Position popover card near highlighted element while staying safely inside viewport
  const cardWidth = 340;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 768;

  let cardTop = Math.max(80, Math.round((viewportHeight - 240) / 2));
  let cardLeft = Math.max(16, Math.round((viewportWidth - cardWidth) / 2));

  if (rect) {
    const spaceBelow = viewportHeight - (rect.top + rect.height);
    if (spaceBelow >= 230) {
      cardTop = rect.top + rect.height + 14;
    } else if (rect.top >= 230) {
      cardTop = Math.max(16, rect.top - 220);
    } else {
      cardTop = Math.max(16, Math.min(viewportHeight - 240, rect.top + 16));
    }

    const preferredLeft = rect.left + rect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(16, Math.min(viewportWidth - cardWidth - 16, preferredLeft));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
      className="no-print fixed inset-0 z-50"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Highlight ring around target button/section */}
      {rect && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-xl border-2 border-blue-500 bg-white/10 shadow-[0_0_0_4px_rgba(37,99,235,0.22)] transition-all duration-200"
          style={{
            top: Math.max(4, rect.top - 6),
            left: Math.max(4, rect.left - 6),
            width: rect.width + 12,
            height: rect.height + 12,
          }}
        />
      )}

      {/* Tutorial Card */}
      <div
        className="fixed z-50 w-[340px] max-w-[calc(100vw-32px)] rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 transition-all duration-200"
        style={{ top: cardTop, left: cardLeft }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono tabular-nums text-blue-700 font-semibold">
              Step {stepIndex + 1} of {TOUR_STEPS.length}
            </div>
            <h2 id="tour-step-title" className="text-base font-bold text-slate-900 mt-0.5">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1.5"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onSwitchTab('activities');
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="inline-flex items-center gap-1 h-9 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800"
            >
              {isLast ? 'Start Tracking' : 'Next'}
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
