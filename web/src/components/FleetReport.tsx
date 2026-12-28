import './FleetReport.css';

type Row = { model_id: string; category: string; quantity: number; mass_kg: number;
  sell_parts: { kept_in_use_kg: number }; upcycle: { kept_in_use_kg: number };
  recovery: { co2e_avoided_min_kg: number; co2e_avoided_max_kg: number; mass_without_factor_kg: number } };
export type FleetData = {
  org_type: string;
  totals: { devices: number; mass_kg: number;
    sell: { kept_kg: number; rm_min: number | null; rm_max: number | null; parts_without_price: number };
    upcycle: { kept_kg: number };
    recovery: { co2e_avoided_min_kg: number; co2e_avoided_max_kg: number; mass_without_factor_kg: number;
      put_another_way?: { tree_seedlings_10y_min: number; tree_seedlings_10y_max: number; kg_co2_per_tree: number; source: string; note: string } };
    what_if_burn: { co2_kg: number; energy_kwh: number; grid_credit_kg: number; open_burn_dioxin_ng_teq: number; mass_without_factor_kg: number };
    hazards: Record<string, number> };
  by_device: Row[];
  unmatched: { rows: number; devices: number; items: { category: string | null; quantity: number; asset_id: string | null }[] };
  /** Rows whose quantity is not a whole number above zero. Listed as written, never counted as one. */
  unread_quantity?: { rows: number; items: { category: string | null; quantity: string; asset_id: string | null }[] };
  caveats: string[];
};
const n = (v: number) => v.toLocaleString('en-MY', { maximumFractionDigits: 1 });

/** An asset list turned into totals. Rows that matched nothing, or whose quantity cannot be read, are listed, not counted. */
export function FleetReport({ report }: { report: FleetData }) {
  const t = report.totals;
  const way = t.recovery.put_another_way;
  if (t.devices === 0) return <section className="k-fleet k-card"><h2 className="k-title">Report</h2><p className="k-muted">No row in the list could be counted.</p><Unread report={report} /><Unmatched report={report} /></section>;
  return (
    <section className="k-fleet" aria-label="Fleet report">
      <header className="k-fleet__head k-card">
        <h2 className="k-title">{n(t.devices)} devices · {n(t.mass_kg)} kg</h2>
        <p className="k-muted">Organisation type: {report.org_type}</p>
      </header>
      <div className="k-fleet__blocks">
        <div className="k-card"><h3 className="k-fleet__h">Reuse or sell the parts</h3><p className="k-fleet__big">{n(t.sell.kept_kg)} kg</p><p className="k-muted">kept in use. {t.sell.rm_min === null ? `No price found for ${n(t.sell.parts_without_price)} parts.` : `RM ${n(t.sell.rm_min)} to ${n(t.sell.rm_max ?? t.sell.rm_min)}`}</p></div>
        <div className="k-card"><h3 className="k-fleet__h">Upcycle</h3><p className="k-fleet__big">{n(t.upcycle.kept_kg)} kg</p><p className="k-muted">kept in use.</p></div>
        <div className="k-card"><h3 className="k-fleet__h">Licensed recovery</h3><p className="k-fleet__big">{n(t.recovery.co2e_avoided_min_kg)}–{n(t.recovery.co2e_avoided_max_kg)} kg CO2e</p><p className="k-muted">avoided if everything is recovered. {n(t.recovery.mass_without_factor_kg)} kg not counted.</p></div>
      </div>
      {way && way.tree_seedlings_10y_max > 0 && (
        <div className="k-card k-fleet__way">
          <h3 className="k-fleet__h">Put another way</h3>
          <p className="k-fleet__big">{way.tree_seedlings_10y_min === way.tree_seedlings_10y_max ? n(way.tree_seedlings_10y_min) : `${n(way.tree_seedlings_10y_min)}–${n(way.tree_seedlings_10y_max)}`} tree seedlings</p>
          <p>Licensed recovery avoids about as much CO2 as that many tree seedlings take up while growing for 10 years ({n(way.kg_co2_per_tree)} kg each).</p>
          <p className="k-muted">{way.note}</p>
          <p className="k-muted k-fleet__source">Source: {way.source}</p>
        </div>
      )}
      <div className="k-fleet__whatif">
        <p className="k-fleet__banner k-stamp">Simulation · not recommended</p>
        <p>Burned in a plant: {n(t.what_if_burn.co2_kg)} kg CO2 released, {n(t.what_if_burn.energy_kwh)} kWh made, replacing {n(t.what_if_burn.grid_credit_kg)} kg CO2e of grid electricity. Circuit boards burned in the open: {n(t.what_if_burn.open_burn_dioxin_ng_teq)} ng TEQ of dioxins. {n(t.what_if_burn.mass_without_factor_kg)} kg not counted.</p>
      </div>
      <table className="k-fleet__table">
        <caption>By device type</caption>
        <thead><tr><th scope="col">Device</th><th scope="col">Count</th><th scope="col">Mass, kg</th><th scope="col">Recovery avoids, kg CO2e</th><th scope="col">Not counted, kg</th></tr></thead>
        <tbody>{report.by_device.map(r => (
          <tr key={r.model_id}><th scope="row">{r.category}</th><td>{n(r.quantity)}</td><td>{n(r.mass_kg)}</td><td>{n(r.recovery.co2e_avoided_min_kg)}–{n(r.recovery.co2e_avoided_max_kg)}</td><td>{n(r.recovery.mass_without_factor_kg)}</td></tr>
        ))}</tbody>
      </table>
      <div className="k-card"><h3 className="k-fleet__h">Devices that contain</h3><ul className="k-fleet__hazards">{Object.entries(t.hazards).map(([h, c]) => <li key={h}><span className="k-fleet__count">{n(c)}</span> {h.replace(/_/g, ' ')}</li>)}</ul></div>
      <Unread report={report} />
      <Unmatched report={report} />
      <div className="k-card"><h3 className="k-fleet__h">Read these with the figures</h3><ul className="k-fleet__caveats">{report.caveats.map(c => <li key={c}>{c}</li>)}</ul></div>
    </section>
  );
}

function Unread({ report }: { report: FleetData }) {
  const u = report.unread_quantity;
  if (!u || u.rows === 0) return null;
  return (
    <div className="k-card k-fleet__unmatched">
      <h3 className="k-fleet__h">Quantity not read · not counted</h3>
      <p className="k-muted">{u.rows} {u.rows === 1 ? 'row' : 'rows'}. A quantity must be a whole number above zero. Put quotes around a number with a comma in it: "1,200".</p>
      <ul>{u.items.map((i, k) => <li key={k}>{i.asset_id ? `${i.asset_id}: ` : ''}{i.category ?? 'no type given'}, quantity given as "{i.quantity}"</li>)}</ul>
    </div>
  );
}

function Unmatched({ report }: { report: FleetData }) {
  const u = report.unmatched;
  if (u.rows === 0) return null;
  return (
    <div className="k-card k-fleet__unmatched">
      <h3 className="k-fleet__h">Not matched · not counted</h3>
      <p className="k-muted">{u.rows} rows, {u.devices} items. Kitar3D does not guess a device type.</p>
      <ul>{u.items.map((i, k) => <li key={k}>{i.asset_id ? `${i.asset_id}: ` : ''}{i.category ?? 'no type given'} × {i.quantity}</li>)}</ul>
    </div>
  );
}
