import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Search, Trash2 } from 'lucide-react';
import { ActivityEntry, Category, ComputedTotals, StudentProfile } from '../types';
import {
  ATAA_TEAMS,
  CATEGORIES,
  CATEGORY_GUIDES,
  END_DATE,
  formatCurrency,
  getCategoryBreakdown,
  getDefaultActivityDate,
  getWeeklyBreakdown,
  GOAL_PER_STUDENT,
  LIMITS,
  sanitizePlainText,
  START_DATE,
  weekBucket,
} from '../utils/nerdathon';

interface ActivityTabProps {
  student: StudentProfile;
  studentLabel: string;
  defaultInitials: string;
  totals: ComputedTotals;
  cloudConnected: boolean;
  onAddActivity: (entry: Omit<ActivityEntry, 'id'>) => void;
  onDeleteActivity: (activityId: string) => void;
  onUpdateStudent: (patch: Partial<StudentProfile>) => void;
}

const QUICK_MINUTES = [15, 30, 45, 60];

export function ActivityTab({
  student,
  studentLabel,
  defaultInitials,
  totals,
  cloudConnected,
  onAddActivity,
  onDeleteActivity,
  onUpdateStudent,
}: ActivityTabProps) {
  const [date, setDate] = useState(getDefaultActivityDate());
  const [category, setCategory] = useState<Category>('BUILD IT');
  const [description, setDescription] = useState('');
  const [minutes, setMinutes] = useState<number>(student.dailyGoalMinutes || 30);
  const [parentInitials, setParentInitials] = useState(defaultInitials);
  const [nonMeetingConfirmed, setNonMeetingConfirmed] = useState(true);
  const [formError, setFormError] = useState('');
  const [showAllIdeas, setShowAllIdeas] = useState(false);

  // Log filters
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | Category>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Custom team editing
  const isPresetTeam = ATAA_TEAMS.includes(student.teamName);
  const [customTeamMode, setCustomTeamMode] = useState(!isPresetTeam);

  useEffect(() => {
    setCustomTeamMode(!ATAA_TEAMS.includes(student.teamName));
  }, [student.id, student.teamName]);

  useEffect(() => {
    if (!parentInitials && defaultInitials) {
      setParentInitials(defaultInitials);
    }
  }, [defaultInitials, parentInitials]);

  const weeklyBreakdown = useMemo(
    () => getWeeklyBreakdown(student.activities),
    [student.activities]
  );

  const categoryBreakdown = useMemo(
    () => getCategoryBreakdown(student.activities),
    [student.activities]
  );

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...student.activities]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((a) => {
        if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
        if (
          q &&
          !a.description.toLowerCase().includes(q) &&
          !a.category.toLowerCase().includes(q) &&
          !a.date.includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [student.activities, categoryFilter, searchQuery]);

  const ballotProgressPercent = totals.totalMinutes % 100;
  const maxWeekMinutes = Math.max(60, ...weeklyBreakdown.map((w) => w.minutes));
  const currentGuide = CATEGORY_GUIDES[category];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (date < START_DATE || date > END_DATE) {
      setFormError(`Activity date must be between ${START_DATE} and ${END_DATE}.`);
      return;
    }
    if (!Number.isFinite(minutes) || minutes < LIMITS.minMinutes || minutes > LIMITS.maxMinutes) {
      setFormError(`Enter a valid duration between ${LIMITS.minMinutes} and ${LIMITS.maxMinutes} minutes.`);
      return;
    }
    if (!nonMeetingConfirmed) {
      setFormError('Scheduled FLL robotics meeting time cannot be logged for Nerd-a-Thon.');
      return;
    }

    onAddActivity({
      date,
      category,
      description:
        sanitizePlainText(description.trim(), LIMITS.description) || `${category} session`,
      minutes: Math.round(minutes),
      parentInitials: sanitizePlainText(
        parentInitials.trim().toUpperCase(),
        LIMITS.defaultInitials
      ),
      nonMeetingConfirmed,
    });
    setDescription('');
  }

  return (
    <div className="space-y-8">
      {/* 4-column KPI strip */}
      <section
        aria-label="Student progress summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Verified minutes</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {totals.totalMinutes}
            </span>
            <span className="text-xs text-slate-500">min</span>
          </div>
          <div className="mt-3">
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${ballotProgressPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-500">
              {totals.minutesToNextBallot} min to next ballot
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Prize ballots</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {totals.ballots}
            </span>
            <span className="text-xs text-slate-500">
              {totals.ballots === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 font-mono tabular-nums">
            {totals.baseBallots} from minutes
            {totals.bonusBallots > 0 ? ' + 1 single-payment' : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Pledged total</div>
          <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900">
            {formatCurrency(totals.totalRaised)}
          </div>
          <p className="mt-3 text-xs font-mono tabular-nums text-slate-500">
            {formatCurrency(totals.collectedTotal)} collected ·{' '}
            {formatCurrency(totals.remainingTotal)} remaining
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Goal progress (${GOAL_PER_STUDENT})
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
              {totals.goalPercent}%
            </span>
            <span className="text-xs text-slate-500">
              {totals.totalRaised >= GOAL_PER_STUDENT ? 'Goal reached' : 'of student target'}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                totals.totalRaised >= GOAL_PER_STUDENT ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{ width: `${totals.goalPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 columns: Activity entry form + Activity log */}
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Log Nerdy Activity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Not just robotics — holiday crafts, Sudoku, chess, reading, and coding all count.
                </p>
              </div>
              <span className="text-xs text-slate-500">
                Recording for <strong className="text-slate-800">{studentLabel}</strong>
              </span>
            </div>

            {/* Category selector + everyday examples */}
            <div data-tour="category-selector" className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-600">
                  Activity category
                </label>
                <button
                  type="button"
                  onClick={() => setShowAllIdeas((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  {showAllIdeas ? 'Hide all category examples' : 'What counts? See all 5 categories'}
                  {showAllIdeas ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-slate-600">{currentGuide.summary}</p>

              {/* Clickable example buttons to pre-fill description */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500 mr-1">Ideas (click to fill):</span>
                {currentGuide.examples.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setDescription(idea)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-700 hover:border-blue-400 hover:bg-blue-50/60 hover:text-blue-800 transition-colors"
                  >
                    {idea}
                  </button>
                ))}
              </div>

              {/* Expandable all-5-categories reference */}
              {showAllIdeas && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">
                    Everyday Holiday Examples by Category
                  </div>
                  <div className="divide-y divide-slate-200/70">
                    {CATEGORIES.map((cat) => (
                      <div key={cat} className="py-2 first:pt-0 last:pb-0 text-xs">
                        <span className="font-semibold text-slate-900">{cat}: </span>
                        <span className="text-slate-600">
                          {CATEGORY_GUIDES[cat].examples.join(' · ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Date, Minutes, Parent Initials */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="activity-date"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Date (Dec 27 – Jan 15)
                </label>
                <input
                  id="activity-date"
                  type="date"
                  min={START_DATE}
                  max={END_DATE}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="activity-minutes"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Minutes
                </label>
                <input
                  id="activity-minutes"
                  type="number"
                  min={LIMITS.minMinutes}
                  max={LIMITS.maxMinutes}
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="parent-initials"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Parent initials
                </label>
                <input
                  id="parent-initials"
                  type="text"
                  maxLength={LIMITS.defaultInitials}
                  placeholder="e.g. JY"
                  value={parentInitials}
                  onChange={(e) => setParentInitials(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick minute presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Quick time:</span>
              {QUICK_MINUTES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMinutes(preset)}
                  className={`px-3 py-1 rounded-md text-xs font-mono tabular-nums border transition-colors ${
                    minutes === preset
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>

            {/* Activity description */}
            <div>
              <label
                htmlFor="activity-notes"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                What did you build, solve, code, invent, or learn?
              </label>
              <input
                id="activity-notes"
                type="text"
                maxLength={LIMITS.description}
                placeholder={`e.g. ${currentGuide.examples[0]}`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* Non-meeting rule confirmation */}
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={nonMeetingConfirmed}
                onChange={(e) => setNonMeetingConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>
                Confirmed outside scheduled FLL robotics meetings{' '}
                <span className="text-slate-500">
                  (regular team practices do not count toward ballots)
                </span>
              </span>
            </label>

            {formError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-xs text-slate-500">
                {cloudConnected
                  ? 'Auto-saves to this browser and your private cloud'
                  : 'Auto-saves privately in this browser'}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add Activity
              </button>
            </div>
          </form>

          {/* Activity History */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-5 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Activity Log
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    {student.activities.length}{' '}
                    {student.activities.length === 1 ? 'entry' : 'entries'} ·{' '}
                    {totals.totalMinutes} verified min
                  </p>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes or date..."
                    className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Filter tabs */}
              <div className="flex flex-wrap items-center gap-1">
                {(['ALL', ...CATEGORIES] as const).map((tab) => {
                  const active = categoryFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setCategoryFilter(tab)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {tab === 'ALL' ? 'All Categories' : tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredActivities.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {student.activities.length === 0
                    ? `No activities logged yet for ${studentLabel}.`
                    : 'No entries match your current filter.'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {student.activities.length === 0
                    ? 'Every 100 verified minutes earns 1 prize ballot between Dec 27, 2026 and Jan 15, 2027.'
                    : 'Try clearing the search box or choosing All Categories.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredActivities.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-medium text-slate-900 break-words">
                        {entry.description || entry.category}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">
                          {entry.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{entry.date}</span>
                        <span aria-hidden="true">·</span>
                        <span>{weekBucket(entry.date)}</span>
                        {entry.parentInitials && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Initials: {entry.parentInitials}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {entry.minutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteActivity(entry.id)}
                        aria-label={`Delete activity from ${entry.date}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 columns: Weekly Breakdown, Category Mix, Student Settings */}
        <div className="lg:col-span-5 space-y-6">
          {/* Weekly Totals */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-slate-900">Weekly Totals</h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Dec 27 – Jan 15
              </span>
            </div>

            <div className="space-y-3.5">
              {weeklyBreakdown.map((item) => {
                const pct = Math.min(100, Math.round((item.minutes / maxWeekMinutes) * 100));
                return (
                  <div key={item.week} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-slate-700 font-medium">{item.week}</span>
                      <span className="font-mono tabular-nums text-slate-900 font-semibold">
                        {item.minutes} min
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-slate-800 rounded-full transition-all duration-200"
                        style={{ width: `${item.minutes > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.count} {item.count === 1 ? 'session' : 'sessions'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Category Breakdown */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Minutes by Category</h2>
            <div className="divide-y divide-slate-100">
              {categoryBreakdown.map((item) => {
                const share =
                  totals.totalMinutes > 0
                    ? Math.round((item.minutes / totals.totalMinutes) * 100)
                    : 0;
                return (
                  <div
                    key={item.category}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-xs text-slate-400">{share}%</span>
                      <span className="font-semibold text-slate-900 w-16 text-right">
                        {item.minutes} min
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active Student Profile Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Student Profile Details
            </h2>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="student-name-input"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Student name
                </label>
                <input
                  id="student-name-input"
                  type="text"
                  maxLength={LIMITS.studentName}
                  placeholder="Enter student's full name"
                  value={student.studentName}
                  onChange={(e) =>
                    onUpdateStudent({
                      studentName: sanitizePlainText(e.target.value, LIMITS.studentName),
                    })
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="student-team-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  ATAA FLL team
                </label>
                {!customTeamMode ? (
                  <select
                    id="student-team-select"
                    value={student.teamName}
                    onChange={(e) => {
                      if (e.target.value === '__CUSTOM__') {
                        setCustomTeamMode(true);
                      } else {
                        onUpdateStudent({ teamName: e.target.value });
                      }
                    }}
                    className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {ATAA_TEAMS.map((team) => (
                      <option key={team} value={team}>
                        {team}
                      </option>
                    ))}
                    <option value="__CUSTOM__">Other / Custom team name...</option>
                  </select>
                ) : (
                  <div className="flex gap-2">
                    <input
                      id="student-team-select"
                      type="text"
                      maxLength={LIMITS.teamName}
                      value={student.teamName}
                      onChange={(e) =>
                        onUpdateStudent({
                          teamName: sanitizePlainText(e.target.value, LIMITS.teamName),
                        })
                      }
                      placeholder="e.g. Team #12345 - Robo Builders"
                      className="flex-1 h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateStudent({ teamName: ATAA_TEAMS[0] });
                        setCustomTeamMode(false);
                      }}
                      className="px-3 h-10 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Presets
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="daily-goal-input"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Daily minute target
                </label>
                <input
                  id="daily-goal-input"
                  type="number"
                  min={LIMITS.minDailyGoal}
                  max={LIMITS.maxDailyGoal}
                  value={student.dailyGoalMinutes}
                  onChange={(e) =>
                    onUpdateStudent({
                      dailyGoalMinutes: Math.min(
                        LIMITS.maxDailyGoal,
                        Math.max(LIMITS.minDailyGoal, Number(e.target.value) || 30)
                      ),
                    })
                  }
                  className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-mono tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={student.singlePaymentBonus}
                  onChange={(e) =>
                    onUpdateStudent({ singlePaymentBonus: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>
                  Single-payment bonus (+1 ballot){' '}
                  <span className="block text-xs text-slate-500">
                    Check if submitting all collected pledges in one combined e-Transfer
                  </span>
                </span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
