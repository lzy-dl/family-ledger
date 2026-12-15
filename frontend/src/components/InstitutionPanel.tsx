import { formatCurrency } from '../lib/format';
import type { InstitutionAssetSummary } from '../types';
import { EmptyState } from './ui';

const COLORS = ['#0071e3', '#34c759', '#ff9f0a', '#af52de', '#ff375f', '#5ac8fa', '#ffd60a', '#8e8e93'];

/** 金融机构资产列表 + 圆形占比图；负资产只显示在列表中，不进入饼图。 */
export function InstitutionPanel({
  items,
  totalAssets,
}: {
  items: InstitutionAssetSummary[];
  totalAssets: number;
}) {
  const visible = items.filter((item) => item.total !== 0);

  return (
    <section className="panel institution-panel">
      <div className="panel-head">
        <h3>金融机构资产</h3>
        <span className="muted">机构合计 {formatCurrency(totalAssets)}</span>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon="🏦"
          title="还没有金融机构"
          description="在收入/支出页添加银行或券商后，这里会显示各机构的资产分布。"
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="🏦"
          title="暂无可展示的机构资产"
          description="各机构资产合计为 0 时不会显示。"
        />
      ) : (
        <div className="institution-layout">
          <div className="institution-list">
            {visible.map((item) => (
              <article
                className="institution-row"
                key={item.institutionId ?? 'unassigned'}
              >
                <div className="institution-main">
                  <span className="institution-name">{item.name}</span>
                  <strong className={item.total < 0 ? 'negative' : ''}>
                    {formatCurrency(item.total)}
                  </strong>
                </div>
                <div className="institution-assets">
                  {item.assets.map((asset) => (
                    <span className="asset-chip" key={asset.assetTypeId}>
                      {asset.name} {formatCurrency(asset.amount)}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <InstitutionDonut items={visible} />
        </div>
      )}
    </section>
  );
}

export function InstitutionDonut({ items }: { items: InstitutionAssetSummary[] }) {
  const positive = items
    .map((item, index) => ({ ...item, color: COLORS[index % COLORS.length] ?? '#8e8e93' }))
    .filter((item) => item.total > 0);
  const total = positive.reduce((sum, item) => sum + item.total, 0);

  if (total <= 0) {
    return (
      <EmptyState
        icon="🍩"
        title="暂无可展示的正资产"
        description="机构余额为 0 或负数时不会进入占比图。"
      />
    );
  }

  let offset = 0;
  const slices = positive.map((item) => {
    const percent = (item.total / total) * 100;
    const slice = { ...item, percent, offset };
    offset += percent;
    return slice;
  });

  return (
    <div className="donut-wrap">
      <div className="donut-box">
        <svg viewBox="0 0 42 42" className="donut" role="img" aria-label="金融机构资产占比">
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--panel-muted)" strokeWidth="6" />
          {slices.map((slice) => (
            <circle
              key={slice.institutionId ?? 'unassigned'}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={slice.color}
              strokeWidth="6"
              pathLength={100}
              strokeDasharray={`${slice.percent} ${100 - slice.percent}`}
              strokeDashoffset={-slice.offset}
              transform="rotate(-90 21 21)"
            />
          ))}
        </svg>
        <div className="donut-center">
          <span>机构资产</span>
          <strong>{formatCurrency(total)}</strong>
        </div>
      </div>

      <div className="legend">
        {slices.map((slice) => (
          <div className="legend-row" key={slice.institutionId ?? 'unassigned'}>
            <span className="legend-dot" style={{ background: slice.color }} />
            <span className="legend-name">{slice.name}</span>
            <span className="legend-percent">{slice.percent.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
