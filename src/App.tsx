import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Cloud, HelpCircle, Printer } from 'lucide-react';
import { ActivityEntry, ParentAccount, PledgeEntry, StudentProfile } from './types';
import { computeTotals, createBlankStudent } from './utils/nerdathon';
import {
  clearLocalParentAccount,
  createDefaultAccount,
  hasMeaningfulData,
  isTourDismissed,
  loadParentAccount,
  markTourDismissed,
  saveParentAccount,
} from './utils/storage';
import { auth, googleProvider } from './lib/firebase';
import {
  createActivityInCloud,
  createPledgeInCloud,
  deleteActivityInCloud,
  deletePledgeInCloud,
  deleteStudentFromCloud,
  loadCloudFamily,
  mergeAccounts,
  saveFullFamilyToCloud,
  syncParentMetadataToCloud,
  syncStudentProfileToCloud,
  updatePledgeCollectedInCloud,
} from './lib/cloudSync';
import { StudentSwitcher } from './components/StudentSwitcher';
import { ActivityTab } from './components/ActivityTab';
import { PledgesTab } from './components/PledgesTab';
import { SubmitSyncTab } from './components/SubmitSyncTab';
import { FamilyTab } from './components/FamilyTab';
import { AddStudentModal } from './components/AddStudentModal';
import { PrintSheet } from './components/PrintSheet';
import { OnboardingTour } from './components/OnboardingTour';

type TabKey = 'activities' | 'pledges' | 'submit' | 'family';

const NAV_TABS: Array<{ key: TabKey; label: string; tourId?: string }> = [
  { key: 'activities', label: 'Activities' },
  { key: 'pledges', label: 'Pledges', tourId: 'nav-pledges' },
  { key: 'submit', label: 'Submit & Sync', tourId: 'nav-submit' },
  { key: 'family', label: 'Family' },
];

export default function App() {
  const [account, setAccount] = useState<ParentAccount>(() => loadParentAccount());
  const [activeTab, setActiveTab] = useState<TabKey>('activities');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => !isTourDismissed());

  // Optional Firebase Auth & personal cloud sync state
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudNotice, setCloudNotice] = useState('');
  const [pendingCloudConflict, setPendingCloudConflict] = useState<{
    cloudData: ParentAccount;
  } | null>(null);

  const accountRef = useRef(account);
  accountRef.current = account;

  const parentDebounceRef = useRef<number | null>(null);
  const studentDebounceRef = useRef<number | null>(null);
  const hydratedUidRef = useRef<string | null>(null);

  // Always auto-save locally to browser localStorage
  useEffect(() => {
    saveParentAccount(account);
  }, [account]);

  // Subscribe to optional Firebase Google Sign-In state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (!user) {
        hydratedUidRef.current = null;
        setPendingCloudConflict(null);
      }
    });
    return unsubscribe;
  }, []);

  // Hydrate or reconcile private cloud data once auth is ready and user signed in
  useEffect(() => {
    if (!authReady || !cloudUser) return;
    if (hydratedUidRef.current === cloudUser.uid) return;
    hydratedUidRef.current = cloudUser.uid;

    let cancelled = false;
    async function hydrateCloud(user: User) {
      setCloudBusy(true);
      setCloudNotice('');
      try {
        const cloudData = await loadCloudFamily(user.uid);
        if (cancelled) return;

        const currentLocal = accountRef.current;
        const localHasData = hasMeaningfulData(currentLocal);

        if (!cloudData) {
          // Brand-new cloud account: upload current local family automatically
          const enriched: ParentAccount = {
            ...currentLocal,
            parentName: currentLocal.parentName || user.displayName || '',
            parentEmail: currentLocal.parentEmail || user.email || '',
          };
          setAccount(enriched);
          await saveFullFamilyToCloud(user.uid, enriched);
          if (!cancelled) {
            setCloudNotice('Saved your browser log to your private cloud account.');
          }
        } else if (!localHasData) {
          // Fresh browser: hydrate directly from private cloud
          setAccount(cloudData);
          setCloudNotice('Loaded your family data from your private cloud account.');
        } else if (JSON.stringify(cloudData) === JSON.stringify(currentLocal)) {
          setCloudNotice('Browser and personal cloud are already up to date.');
        } else {
          // Both browser and cloud have data: let parent choose safely
          setPendingCloudConflict({ cloudData });
        }
      } catch {
        if (!cancelled) {
          setCloudNotice(
            'Could not reach personal cloud right now. Your browser auto-save is still active.'
          );
        }
      } finally {
        if (!cancelled) setCloudBusy(false);
      }
    }

    void hydrateCloud(cloudUser);
    return () => {
      cancelled = true;
    };
  }, [authReady, cloudUser]);

  const activeStudent = useMemo(() => {
    return (
      account.students.find((s) => s.id === account.activeStudentId) ?? account.students[0]
    );
  }, [account.students, account.activeStudentId]);

  const activeStudentIndex = account.students.findIndex((s) => s.id === activeStudent.id);
  const activeStudentLabel =
    activeStudent.studentName.trim() || `Student ${activeStudentIndex + 1}`;

  const totals = useMemo(
    () =>
      computeTotals(
        activeStudent.activities,
        activeStudent.pledges,
        activeStudent.singlePaymentBonus
      ),
    [activeStudent.activities, activeStudent.pledges, activeStudent.singlePaymentBonus]
  );

  function scheduleParentCloudSync(nextAccount: ParentAccount) {
    if (!cloudUser) return;
    if (parentDebounceRef.current) window.clearTimeout(parentDebounceRef.current);
    const uid = cloudUser.uid;
    parentDebounceRef.current = window.setTimeout(() => {
      void syncParentMetadataToCloud(uid, nextAccount).catch(() => {
        setCloudNotice('Saved in browser; cloud sync will retry on next change.');
      });
    }, 1000);
  }

  function scheduleStudentCloudSync(nextAccount: ParentAccount, nextStudent: StudentProfile) {
    if (!cloudUser) return;
    if (studentDebounceRef.current) window.clearTimeout(studentDebounceRef.current);
    const uid = cloudUser.uid;
    studentDebounceRef.current = window.setTimeout(() => {
      void syncStudentProfileToCloud(uid, nextAccount, nextStudent).catch(() => {
        setCloudNotice('Saved in browser; cloud sync will retry on next change.');
      });
    }, 1000);
  }

  function updateAccount(patch: Partial<ParentAccount>) {
    setAccount((prev) => {
      const next = { ...prev, ...patch };
      scheduleParentCloudSync(next);
      return next;
    });
  }

  function updateActiveStudent(patch: Partial<StudentProfile>) {
    setAccount((prev) => {
      let updatedStudent: StudentProfile | null = null;
      const next: ParentAccount = {
        ...prev,
        students: prev.students.map((s) => {
          if (s.id !== activeStudent.id) return s;
          updatedStudent = { ...s, ...patch };
          return updatedStudent;
        }),
      };
      if (updatedStudent) {
        scheduleStudentCloudSync(next, updatedStudent);
      }
      return next;
    });
  }

  function handleSelectStudent(studentId: string) {
    updateAccount({ activeStudentId: studentId });
  }

  function handleAddStudent(studentName: string, teamName: string, dailyGoalMinutes: number) {
    const newStudent = createBlankStudent({
      studentName,
      teamName,
      dailyGoalMinutes,
      parentSignature: account.parentSignature,
    });
    const next: ParentAccount = {
      ...account,
      students: [...account.students, newStudent],
      activeStudentId: newStudent.id,
    };
    setAccount(next);
    setActiveTab('activities');
    if (cloudUser) {
      void syncStudentProfileToCloud(cloudUser.uid, next, newStudent)
        .then(() => syncParentMetadataToCloud(cloudUser.uid, next))
        .catch(() => setCloudNotice('Added student locally; click Sync Now to update cloud.'));
    }
  }

  function handleDeleteStudent(studentId: string) {
    if (account.students.length <= 1) return;
    const remaining = account.students.filter((s) => s.id !== studentId);
    const nextActiveId =
      account.activeStudentId === studentId ? remaining[0].id : account.activeStudentId;
    const next: ParentAccount = {
      ...account,
      students: remaining,
      activeStudentId: nextActiveId,
    };
    setAccount(next);
    if (cloudUser) {
      void deleteStudentFromCloud(cloudUser.uid, studentId)
        .then(() => syncParentMetadataToCloud(cloudUser.uid, next))
        .catch(() => setCloudNotice('Removed locally; click Sync Now to update cloud.'));
    }
  }

  function handleAddActivity(entry: Omit<ActivityEntry, 'id'>) {
    const newEntry: ActivityEntry = {
      ...entry,
      id: crypto.randomUUID(),
    };
    const next: ParentAccount = {
      ...account,
      defaultInitials: account.defaultInitials || entry.parentInitials,
      students: account.students.map((s) =>
        s.id === activeStudent.id ? { ...s, activities: [newEntry, ...s.activities] } : s
      ),
    };
    setAccount(next);
    if (cloudUser) {
      void createActivityInCloud(cloudUser.uid, next, activeStudent, newEntry).catch(() => {
        setCloudNotice('Activity saved in browser; click Sync Now to update cloud.');
      });
    }
  }

  function handleDeleteActivity(activityId: string) {
    setAccount((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === activeStudent.id
          ? { ...s, activities: s.activities.filter((a) => a.id !== activityId) }
          : s
      ),
    }));
    if (cloudUser) {
      void deleteActivityInCloud(cloudUser.uid, activeStudent.id, activityId).catch(() => {
        setCloudNotice('Activity deleted locally; click Sync Now to update cloud.');
      });
    }
  }

  function handleAddPledge(pledge: Omit<PledgeEntry, 'id'>) {
    const newPledge: PledgeEntry = {
      ...pledge,
      id: crypto.randomUUID(),
    };
    const next: ParentAccount = {
      ...account,
      students: account.students.map((s) =>
        s.id === activeStudent.id ? { ...s, pledges: [...s.pledges, newPledge] } : s
      ),
    };
    setAccount(next);
    if (cloudUser) {
      void createPledgeInCloud(cloudUser.uid, next, activeStudent, newPledge).catch(() => {
        setCloudNotice('Pledge saved in browser; click Sync Now to update cloud.');
      });
    }
  }

  function handleTogglePledgeCollected(pledgeId: string) {
    let nextCollected = false;
    setAccount((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== activeStudent.id) return s;
        return {
          ...s,
          pledges: s.pledges.map((p) => {
            if (p.id !== pledgeId) return p;
            nextCollected = !p.collected;
            return { ...p, collected: nextCollected };
          }),
        };
      }),
    }));
    if (cloudUser) {
      void updatePledgeCollectedInCloud(
        cloudUser.uid,
        activeStudent.id,
        pledgeId,
        nextCollected
      ).catch(() => {
        setCloudNotice('Updated locally; click Sync Now to update cloud.');
      });
    }
  }

  function handleDeletePledge(pledgeId: string) {
    setAccount((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === activeStudent.id
          ? { ...s, pledges: s.pledges.filter((p) => p.id !== pledgeId) }
          : s
      ),
    }));
    if (cloudUser) {
      void deletePledgeInCloud(cloudUser.uid, activeStudent.id, pledgeId).catch(() => {
        setCloudNotice('Deleted locally; click Sync Now to update cloud.');
      });
    }
  }

  async function handleSignInGoogle() {
    setCloudBusy(true);
    setCloudNotice('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setCloudNotice('Sign-in was cancelled or blocked by the browser popup blocker.');
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleSignOut(clearBrowserCopy: boolean) {
    setCloudBusy(true);
    try {
      await signOut(auth);
      setPendingCloudConflict(null);
      if (clearBrowserCopy) {
        clearLocalParentAccount();
        setAccount(createDefaultAccount());
        setCloudNotice('Signed out and cleared local browser data.');
      } else {
        setCloudNotice('Signed out. Your local browser copy remains saved on this device.');
      }
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleManualCloudBackup() {
    if (!cloudUser) return;
    setCloudBusy(true);
    setCloudNotice('');
    try {
      await saveFullFamilyToCloud(cloudUser.uid, accountRef.current);
      setCloudNotice('Synced all student profiles, activities, and pledges to your private cloud.');
    } catch {
      setCloudNotice('Sync failed. Check your connection and try again.');
    } finally {
      setCloudBusy(false);
    }
  }

  async function resolveCloudConflict(choice: 'cloud' | 'merge' | 'local') {
    if (!cloudUser || !pendingCloudConflict) return;
    setCloudBusy(true);
    try {
      if (choice === 'cloud') {
        setAccount(pendingCloudConflict.cloudData);
        setCloudNotice('Loaded your private cloud copy onto this device.');
      } else if (choice === 'merge') {
        const merged = mergeAccounts(pendingCloudConflict.cloudData, accountRef.current);
        setAccount(merged);
        await saveFullFamilyToCloud(cloudUser.uid, merged);
        setCloudNotice('Merged browser and cloud records into your private cloud.');
      } else {
        await saveFullFamilyToCloud(cloudUser.uid, accountRef.current);
        setCloudNotice('Uploaded this browser’s records to your private cloud.');
      }
      setPendingCloudConflict(null);
    } catch {
      setCloudNotice('Could not complete cloud sync. Try Sync Now in Submit & Sync.');
    } finally {
      setCloudBusy(false);
    }
  }

  const handleCloseTour = useCallback(() => {
    markTourDismissed();
    setTourOpen(false);
  }, []);

  const handleTourSwitchTab = useCallback((tab: TabKey) => {
    setActiveTab(tab);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar: 3-zone contract with Student Profile Selector Dropdown */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('activities');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            FLL Nerd-a-Thon
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-tour={tab.tourId}
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-700 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <StudentSwitcher
            students={account.students}
            activeStudentId={activeStudent.id}
            onSelectStudent={handleSelectStudent}
            onOpenAddModal={() => setAddModalOpen(true)}
            onManageFamily={() => setActiveTab('family')}
          />
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile sections"
          className="md:hidden border-t border-slate-100 px-4 flex items-center gap-1 overflow-x-auto"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace */}
      <main id="top" className="no-print max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Cloud vs Local merge prompt (only when both have distinct records) */}
        {pendingCloudConflict && (
          <section
            aria-label="Choose cloud or browser data"
            className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 max-w-2xl">
              <h2 className="text-sm font-semibold text-slate-900">
                Data found in both this browser and your personal cloud
              </h2>
              <p className="text-xs text-slate-700">
                Choose whether to combine both copies, load your saved cloud copy, or keep what is
                in this browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void resolveCloudConflict('merge')}
                className="h-9 px-3.5 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
              >
                Merge Both
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void resolveCloudConflict('cloud')}
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                Use Cloud Copy
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => void resolveCloudConflict('local')}
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                Keep Browser Copy
              </button>
            </div>
          </section>
        )}

        {/* Contextual Student Banner */}
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              {activeTab === 'family' ? 'Family Account & Students' : activeStudentLabel}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
              {activeTab === 'family' ? (
                <>
                  <span>{account.parentEmail || 'Add parent email below'}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {account.students.length}{' '}
                    {account.students.length === 1 ? 'student profile' : 'student profiles'}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-medium text-slate-800">{activeStudent.teamName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Dec 27, 2026 – Jan 15, 2027</span>
                  <span aria-hidden="true">·</span>
                  <span>Deadline: Jan 17, 11:59 PM</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
              Tutorial Guide
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('submit')}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-slate-500" />
              {cloudUser ? 'Cloud Synced' : 'Optional Cloud Login'}
            </button>

            {activeTab !== 'family' && (
              <>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  + Add Sibling
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  Print Log
                </button>
              </>
            )}
          </div>
        </section>

        {activeTab === 'activities' && (
          <ActivityTab
            student={activeStudent}
            studentLabel={activeStudentLabel}
            defaultInitials={account.defaultInitials}
            totals={totals}
            cloudConnected={Boolean(cloudUser)}
            onAddActivity={handleAddActivity}
            onDeleteActivity={handleDeleteActivity}
            onUpdateStudent={updateActiveStudent}
          />
        )}

        {activeTab === 'pledges' && (
          <PledgesTab
            student={activeStudent}
            studentLabel={activeStudentLabel}
            totals={totals}
            onAddPledge={handleAddPledge}
            onToggleCollected={handleTogglePledgeCollected}
            onDeletePledge={handleDeletePledge}
            onUpdateStudent={updateActiveStudent}
          />
        )}

        {activeTab === 'submit' && (
          <SubmitSyncTab
            account={account}
            student={activeStudent}
            studentLabel={activeStudentLabel}
            totals={totals}
            cloudUser={cloudUser}
            cloudBusy={cloudBusy}
            cloudNotice={cloudNotice}
            onSignInGoogle={() => void handleSignInGoogle()}
            onSignOut={(clearCopy) => void handleSignOut(clearCopy)}
            onManualCloudBackup={() => void handleManualCloudBackup()}
            onUpdateAccount={updateAccount}
            onUpdateStudent={updateActiveStudent}
            onImportAccount={(imported) => {
              setAccount(imported);
              if (cloudUser) {
                void saveFullFamilyToCloud(cloudUser.uid, imported).catch(() => {
                  setCloudNotice('Restored locally; click Sync Now to save to cloud.');
                });
              }
            }}
          />
        )}

        {activeTab === 'family' && (
          <FamilyTab
            account={account}
            onUpdateAccount={updateAccount}
            onSelectStudent={(id) => {
              handleSelectStudent(id);
              setActiveTab('activities');
            }}
            onOpenAddModal={() => setAddModalOpen(true)}
            onDeleteStudent={handleDeleteStudent}
          />
        )}

        <footer className="border-t border-slate-200 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>ATAA FIRST LEGO League · 2026–2027 New Year&apos;s Nerd-a-Thon</span>
          <span>
            {cloudUser
              ? `Auto-saved in browser & private cloud (${cloudUser.email})`
              : 'Auto-saved privately in this browser · Optional cloud login & offline backups in Submit & Sync'}
          </span>
        </footer>
      </main>

      <AddStudentModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddStudent}
      />

      <OnboardingTour
        open={tourOpen}
        onClose={handleCloseTour}
        onSwitchTab={handleTourSwitchTab}
      />

      <PrintSheet
        account={account}
        student={activeStudent}
        studentLabel={activeStudentLabel}
        totals={totals}
      />
    </div>
  );
}
