import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  Download,
  LogIn,
  LogOut,
  Mail,
  Printer,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { ComputedTotals, ParentAccount, StudentProfile } from '../types';
import {
  exportFamilyBackupJson,
  exportFamilySummaryCsv,
  exportStudentActivitiesCsv,
  exportStudentPledgesCsv,
} from '../utils/csv';
import {
  computeTotals,
  formatCurrency,
  FUNDRAISING_EMAIL,
  LIMITS,
  PAYMENT_EMAIL,
  sanitizePlainText,
  SUBMISSION_DEADLINE,
} from '../utils/nerdathon';
import { parseImportedAccount } from '../utils/storage';

interface SubmitSyncTabProps {
  account: ParentAccount;
  student: StudentProfile;
  studentLabel: string;
  totals: ComputedTotals;
  cloudUser: User | null;
  cloudBusy: boolean;
  cloudNotice: string;
  onSignInGoogle: () => void;
  onSignOut: (clearBrowserCopy: boolean) => void;
  onManualCloudBackup: () => void;
  onUpdateAccount: (patch: Partial<ParentAccount>) => void;
  onUpdateStudent: (patch: Partial<StudentProfile>) => void;
  onImportAccount: (imported: ParentAccount) => void;
}

export function SubmitSyncTab({
  account,
  student,
  studentLabel,
  totals,
  cloudUser,
  cloudBusy,
  cloudNotice,
  onSignInGoogle,
  onSignOut,
  onManualCloudBackup,
  onUpdateAccount,
  onUpdateStudent,
  onImportAccount,
}: SubmitSyncTabProps) {
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [importStatus, setImportStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const familyTotalRaised = account.students.reduce((sum, s) => {
    const t = computeTotals(s.activities, s.pledges, s.singlePaymentBonus);
    return sum + t.totalRaised;
  }, 0);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      setCopiedKey('');
    }
  }

  function handleJsonImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setImportStatus('File is too large. Choose a backup JSON exported from this tracker.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedAccount(String(reader.result ?? ''));
      if (!parsed) {
        setImportStatus('Invalid backup file. Select a JSON file exported from this tracker.');
        return;
      }
      onImportAccount(parsed);
      setImportStatus(
        `Restored ${parsed.students.length} student ${
          parsed.students.length === 1 ? 'profile' : 'profiles'
        } from backup.`
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const mailtoSubject = encodeURIComponent(
    `FLL Nerd-a-Thon Submission - ${studentLabel} (${student.teamName})`
  );
  const mailtoBody = encodeURIComponent(
    [
      `Student: ${studentLabel}`,
      `Team: ${student.teamName}`,
      `Parent: ${account.parentName || '(Add name)'} (${account.parentEmail || '(Add email)'})`,
      `Verified Minutes: ${totals.totalMinutes}`,
      `Prize Ballots: ${totals.ballots}${student.singlePaymentBonus ? ' (includes +1 single-payment bonus)' : ''}`,
      `Total Pledged / Submitted: ${formatCurrency(totals.totalRaised)}`,
      '',
      'Attached: Activity & pledge log / e-Transfer confirmation.',
    ].join('\n')
  );

  return (
    <div className="space-y-6">
      {/* Submission Steps & Payment Instructions */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Official Submission &amp; Payment Steps
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Complete all steps by <strong className="text-slate-900">{SUBMISSION_DEADLINE}</strong> to
              finalize prize ballots for <strong className="text-slate-900">{studentLabel}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF Sheet
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-blue-700 font-mono">01. Collect Pledges</div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Total raised for <strong>{studentLabel}</strong> is{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatCurrency(totals.totalRaised)}
              </span>
              {account.students.length > 1 && (
                <>
                  {' '}
                  (Combined family total:{' '}
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrency(familyTotalRaised)}
                  </span>
                  ).
                </>
              )}{' '}
              Submitting all pledges in a single combined e-Transfer awards{' '}
              <strong>+1 bonus prize ballot</strong>.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-blue-700 font-mono">02. Send e-Transfer</div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Send your e-Transfer to the ATAA treasurer email below and include your child&apos;s
              name and team number in the transfer message.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-mono text-slate-900 truncate">{PAYMENT_EMAIL}</span>
              <button
                type="button"
                onClick={() => copyText('payment', PAYMENT_EMAIL)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                {copiedKey === 'payment' ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-blue-700 font-mono">
              03. Email Confirmation &amp; Log
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Forward your e-Transfer confirmation along with the exported CSV or printed PDF sheet
              to the fundraising coordinator.
            </p>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-mono text-slate-900 truncate">
                {FUNDRAISING_EMAIL}
              </span>
              <button
                type="button"
                onClick={() => copyText('fundraising', FUNDRAISING_EMAIL)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                {copiedKey === 'fundraising' ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            <a
              href={`mailto:${FUNDRAISING_EMAIL}?subject=${mailtoSubject}&body=${mailtoBody}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline pt-1"
            >
              <Mail className="w-3.5 h-3.5" />
              Draft submission email
            </a>
          </div>
        </div>

        {/* Parent sign-off checklist */}
        <div className="border-t border-slate-100 pt-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-700">
              Checklist for {studentLabel}
            </div>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={student.singlePaymentBonus}
                onChange={(e) => onUpdateStudent({ singlePaymentBonus: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Single combined payment (+1 bonus ballot)
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(student.paymentConfirmed)}
                onChange={(e) => onUpdateStudent({ paymentConfirmed: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              e-Transfer sent to {PAYMENT_EMAIL}
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(student.emailSent)}
                onChange={(e) => onUpdateStudent({ emailSent: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              Confirmation &amp; log sent to {FUNDRAISING_EMAIL}
            </label>
          </div>

          <div>
            <label
              htmlFor="parent-signature-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Parent verification signature (appears on printed sheet)
            </label>
            <input
              id="parent-signature-input"
              type="text"
              maxLength={LIMITS.parentSignature}
              placeholder="Type parent full name to certify non-meeting minutes"
              value={student.parentSignature || account.parentSignature}
              onChange={(e) => {
                const clean = sanitizePlainText(e.target.value, LIMITS.parentSignature);
                onUpdateStudent({ parentSignature: clean });
                onUpdateAccount({ parentSignature: clean });
              }}
              className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Browser Backup/CSV + Optional Private Cloud Sync */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Browser Auto-Save, CSV & Offline Backup/Restore */}
        <section
          data-tour="backup-restore"
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Browser Auto-Save, CSV &amp; Backups (No Login Needed)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Your entries auto-save privately in this browser&apos;s storage. Export CSVs for
              submission or download a JSON backup file to restore your family log on another
              device.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => exportStudentActivitiesCsv(account, student)}
              className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Activities CSV ({studentLabel})
            </button>
            <button
              type="button"
              onClick={() => exportStudentPledgesCsv(account, student)}
              className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Pledges CSV ({studentLabel})
            </button>
            <button
              type="button"
              onClick={() => exportFamilySummaryCsv(account)}
              className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap sm:col-span-2"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export All Students Summary CSV ({account.students.length}{' '}
              {account.students.length === 1 ? 'student' : 'students'})
            </button>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2.5">
            <div className="text-xs font-medium text-slate-700">
              Save or restore a backup file (works without an account)
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => exportFamilyBackupJson(account)}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download Backup (.json)
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore Backup (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleJsonImport}
                className="hidden"
              />
            </div>
            {importStatus && <p className="text-xs text-slate-700">{importStatus}</p>}
          </div>
        </section>

        {/* Optional Personal Cloud Backup (Google Sign-In) */}
        <section
          data-tour="cloud-sync"
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Optional Personal Cloud Sync
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Sign in with a parent Google account to privately sync your children&apos;s logs
                across phone and computer. Completely optional — never tracked centrally.
              </p>
            </div>
            <Cloud className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          </div>

          {cloudUser ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-1">
                <div className="text-xs font-semibold text-emerald-800">
                  Private cloud sync active
                </div>
                <div className="text-sm font-medium text-slate-900 truncate">
                  {cloudUser.displayName || 'Parent Account'}
                </div>
                <div className="text-xs font-mono text-slate-600 truncate">
                  {cloudUser.email}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onManualCloudBackup}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => onSignOut(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => onSignOut(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-red-200 bg-white text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                >
                  Sign Out &amp; Clear Browser
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                {cloudBusy ? 'Signing in...' : 'Sign in with Google for Personal Cloud Sync'}
              </button>
              <p className="text-xs text-slate-500">
                Using a shared or school computer? You can sign out and clear the local browser
                copy anytime.
              </p>
            </div>
          )}

          {cloudNotice && (
            <p className="text-xs rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              {cloudNotice}
            </p>
          )}

          <div className="border-t border-slate-100 pt-3.5 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-700">Privacy &amp; security:</strong> Browser
              auto-save stays isolated to this website, cloud records are locked strictly to your
              verified Google user ID, and no data is sent to third-party webhooks.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
