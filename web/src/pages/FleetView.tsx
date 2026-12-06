import type { OrgType } from '../types';
import { AssetListForm } from '../components/AssetListForm';
import { FleetReport, type FleetData } from '../components/FleetReport';
import { EndScenes, type EndScenesData } from '../components/EndScenes';
import './pages.css';

/** Organisations: a list of written-off assets in, one report out. */
export function FleetView({ report, busy = false, error, onSubmit, onReset, ends = null }: { ends?: EndScenesData | null; report: FleetData | null; busy?: boolean; error?: string | null; onSubmit: (input: { csv: string; org_type: OrgType }) => void; onReset: () => void }) {
  return (
    <div className="k-page k-page--single">
      <div className="k-page__main">
        {!report ? <AssetListForm onSubmit={onSubmit} busy={busy} error={error} /> : (
          <>
            <div className="k-page__row k-page__row--end">
              <button type="button" className="k-page__reset" onClick={() => window.print()}>Print the report</button>
              <button type="button" className="k-page__reset" onClick={onReset}>Another list</button>
            </div>
            <FleetReport report={report} />
            {ends && <EndScenes data={ends} />}
          </>
        )}
      </div>
    </div>
  );
}
