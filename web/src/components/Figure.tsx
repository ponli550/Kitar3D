import type { Figure as FigureData } from '../types';
import './Figure.css';

const fmt = (n: number) => n.toLocaleString('en-MY', { maximumFractionDigits: 3 });

/** One number from the backend, with its unit, tags and source. A missing value is said, never hidden. */
export function Figure({ figure }: { figure: FigureData }) {
  const missing = figure.value === null || figure.value === undefined;
  return (
    <div className={`k-figure${missing ? ' k-figure--missing' : ''}`}>
      <div className="k-figure__label">{figure.label}</div>
      <div className="k-figure__value">
        {missing ? 'Not measured yet' : (
          <>
            {figure.upper_bound && <span className="k-figure__bound">at most </span>}
            {fmt(figure.value as number)} <span className="k-figure__unit">{figure.unit}</span>
          </>
        )}
      </div>
      <div className="k-figure__tags">
        {figure.estimated && !missing && <span className="k-tag">estimate</span>}
        {figure.upper_bound && <span className="k-tag k-tag--warning">upper bound</span>}
      </div>
      {figure.note && <p className="k-figure__note">{figure.note}</p>}
      {figure.source && (
        <details className="k-figure__source">
          <summary>Source</summary>
          <p>{figure.source}</p>
        </details>
      )}
    </div>
  );
}
