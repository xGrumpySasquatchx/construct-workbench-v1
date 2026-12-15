import { useState, type ReactNode } from 'react';
import type { QcReport } from '../model/qc';
import { DockableShell, useDockablePanel } from './panelChrome';

const TONE_LABEL: Record<string, string> = {
  pass: 'Pass',
  fail: 'Fail',
  warn: 'Warn',
  info: 'Info',
};

export function QcRegistrationPanel({
  report,
  showRegister,
  registered,
  registerTitle,
  onRegister,
  extras,
}: {
  report: QcReport;
  showRegister?: boolean;
  registered?: boolean;
  registerTitle?: string;
  onRegister?: () => void;
  extras?: ReactNode;
}) {
  const chrome = useDockablePanel({
    id: 'qc-registration',
    title: 'QC & Registration',
    storageKey: 'construct-workbench-v1-qc-size',
    popoutName: 'construct-workbench-qc-registration',
  });
  const [copied, setCopied] = useState('');

  return (
    <DockableShell
      title="QC & Registration"
      chrome={chrome}
      meta={
        <span className="sm">
          {report.checks.filter((c) => c.tone === 'pass').length}/{report.checks.length} pass
          {report.demo ? ' · seeded' : ''}
        </span>
      }
    >
      <p className="sm cmap-lead">{report.summary}</p>
      <ul className="qc-list" aria-label="QC checks">
        {report.checks.map((item) => (
          <li key={item.id} className={`qc-row is-${item.tone}`}>
            <span className={`qc-pill is-${item.tone}`}>{TONE_LABEL[item.tone] ?? item.tone}</span>
            <span className="qc-copy">
              <span className="nm">{item.label}</span>
              <span className="sm">{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="row qc-actions">
        {showRegister ? (
          <button
            className="btn primary"
            type="button"
            disabled={!report.canRegister || !onRegister || Boolean(registered)}
            title={registerTitle}
            onClick={() => {
              onRegister?.();
              setCopied('Register constructs');
              window.setTimeout(() => setCopied(''), 1600);
            }}
          >
            {copied === 'Register constructs' || registered ? 'Registered' : 'Register constructs'}
          </button>
        ) : null}
        <button
          className="btn"
          type="button"
          onClick={() => {
            const text = report.checks.map((c) => `${TONE_LABEL[c.tone]}\t${c.label}\t${c.detail}`).join('\n');
            const done = () => {
              setCopied('Copy QC');
              window.setTimeout(() => setCopied(''), 1600);
            };
            if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(done);
            else done();
          }}
        >
          {copied === 'Copy QC' ? 'Copied' : 'Copy QC report'}
        </button>
      </div>
      {extras}
    </DockableShell>
  );
}
