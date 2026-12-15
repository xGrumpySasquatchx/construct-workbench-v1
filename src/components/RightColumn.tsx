import type { ReactNode } from 'react';
import type { ConstructMapDoc } from '../model/mapview';
import type { QcReport } from '../model/qc';
import { ConstructMapPanel } from './ConstructMap';
import { SideDockGroup } from './panelChrome';
import { QcRegistrationPanel } from './QcRegistration';

export function RightColumn({
  viewer,
  mapDocs,
  mapDemo,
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
  mapDocs: ConstructMapDoc[];
  mapDemo?: boolean;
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
      <aside className="panel basket is-folded" aria-label="Viewer, Construct Map, and QC">
        <div className="panel-h" onClick={onFoldColumn}>
          <h2>Viewer · Map · QC</h2>
          <div className="panel-h-act">{fold}</div>
        </div>
      </aside>
    );
  }

  return (
    <SideDockGroup>
      <div className="basket-stack" aria-label="Right panels">
        {viewer}
        <ConstructMapPanel docs={mapDocs} demo={mapDemo} />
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
