import type { ReactNode } from 'react';
import type { QcReport } from '../model/qc';
import { SideDockGroup } from './panelChrome';
import { QcRegistrationPanel } from './QcRegistration';

export function RightColumn({
  viewer,
  report,
  showRegister,
  registered,
  registerTitle,
  onRegister,
  qcExtras,
  columnOpen,
  onFoldColumn,
  fold,
  grip,
}: {
  viewer?: ReactNode;
  report: QcReport;
  showRegister?: boolean;
  registered?: boolean;
  registerTitle?: string;
  onRegister?: () => void;
  qcExtras?: ReactNode;
  columnOpen: boolean;
  onFoldColumn: () => void;
  fold: ReactNode;
  grip: ReactNode;
}) {
  if (!columnOpen) {
    return (
      <aside className="panel basket is-folded" aria-label="Viewer and QC">
        <div className="panel-h" onClick={onFoldColumn}>
          <h2>Viewer · QC</h2>
          <div className="panel-h-act">{fold}</div>
        </div>
      </aside>
    );
  }

  return (
    <SideDockGroup>
      <div className="basket-stack" aria-label="Right panels">
        {viewer}
        <QcRegistrationPanel
          report={report}
          showRegister={showRegister}
          registered={registered}
          registerTitle={registerTitle}
          onRegister={onRegister}
          extras={qcExtras}
        />
        {grip}
      </div>
    </SideDockGroup>
  );
}
