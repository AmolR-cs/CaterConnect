import { Link } from 'react-router-dom';

import type { RecommendationItem } from '../../lib/events';
import { NOT_LISTED, stripDemo } from '../discovery/format';
import { FactorRows } from './FactorRows';
import { MatchChip } from './MatchChip';
import { MatchReasons } from './MatchReasons';
import type { CompareCell, CompareRow } from './compareRows';

function Cell({ cell }: { cell: CompareCell }) {
  switch (cell.kind) {
    case 'score':
      return <MatchChip score={cell.score} />;
    case 'reasons':
      return <MatchReasons reasons={cell.items} />;
    case 'factors':
      return <FactorRows factors={cell.factors} />;
    case 'text':
      return <span className="text-sm text-ink">{cell.text}</span>;
    case 'missing':
      return <span className="text-sm text-ink-muted">{NOT_LISTED}</span>;
  }
}

interface LayoutProps {
  rows: CompareRow[];
  items: RecommendationItem[];
}

const HEADER_CELL =
  'sticky left-0 z-10 min-w-40 border-b border-r border-line bg-[var(--color-surface-raised)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted';

/** Desktop: the attribute column stays pinned while the caterer columns scroll sideways. */
export function CompareTable({ rows, items }: LayoutProps) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          Comparison of {items.length} caterers, attribute by attribute
        </caption>
        <thead>
          <tr>
            <th scope="col" className={HEADER_CELL}>
              Attribute
            </th>
            {items.map((item) => (
              <th
                key={item.catererId}
                scope="col"
                className="min-w-56 border-b border-line bg-[var(--color-surface-raised)] px-4 py-3 align-bottom"
              >
                <Link
                  to={`/caterers/${item.catererId}`}
                  className="font-display text-base font-semibold text-ink hover:text-primary transition-colors"
                >
                  {stripDemo(item.businessName)}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="hover:bg-primary-50/10 transition-colors">
              <th scope="row" className={HEADER_CELL}>
                {row.label}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={items[index].catererId}
                  className="border-b border-line px-4 py-3 align-top"
                >
                  <Cell cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Below 768 px the table becomes one stacked block per attribute (DESIGN_SYSTEM.md §7). */
export function CompareStacked({ rows, items }: LayoutProps) {
  return (
    <div className="flex flex-col gap-4 md:hidden">
      {rows.map((row) => (
        <section
          key={row.key}
          aria-label={row.label}
          className="rounded-[var(--radius-md)] border border-line bg-[var(--color-surface-raised)] p-4 shadow-card"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {row.label}
          </h3>
          <dl className="mt-3 flex flex-col gap-3">
            {row.cells.map((cell, index) => (
              <div key={items[index].catererId}>
                <dt className="text-sm font-semibold text-ink">{stripDemo(items[index].businessName)}</dt>
                <dd className="mt-1">
                  <Cell cell={cell} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
