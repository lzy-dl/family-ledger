import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { InstitutionAssetSummary } from '../types';
import { InstitutionDonut, InstitutionPanel } from './InstitutionPanel';

const ITEMS: InstitutionAssetSummary[] = [
  {
    institutionId: 'inst-1',
    name: '招商银行',
    total: 800,
    assets: [
      { assetTypeId: 'at-fixed', name: '定期', amount: 600 },
      { assetTypeId: 'at-demand', name: '活期', amount: 200 },
    ],
  },
  {
    institutionId: null,
    name: '未分配',
    total: 200,
    assets: [
      { assetTypeId: 'at-fixed', name: '定期', amount: 0 },
      { assetTypeId: 'at-demand', name: '活期', amount: 200 },
    ],
  },
];

describe('InstitutionPanel', () => {
  it('展示机构合计、资产分项与占比图例', () => {
    render(<InstitutionPanel items={ITEMS} totalAssets={1000} />);

    expect(screen.getByText('金融机构资产')).toBeInTheDocument();
    expect(screen.getAllByText('招商银行').length).toBeGreaterThan(0);
    expect(screen.getAllByText('未分配').length).toBeGreaterThan(0);
    expect(screen.getByText('定期 ¥600.00')).toBeInTheDocument();
    expect(screen.getByText('80.0%')).toBeInTheDocument();
    expect(screen.getByText('20.0%')).toBeInTheDocument();
  });

  it('没有机构时显示空状态', () => {
    render(<InstitutionPanel items={[]} totalAssets={0} />);

    expect(screen.getByText('还没有金融机构')).toBeInTheDocument();
  });

  it('合计为 0 的机构不显示在列表与占比图中', () => {
    const items: InstitutionAssetSummary[] = [
      ...ITEMS,
      {
        institutionId: 'inst-zero',
        name: '空机构',
        total: 0,
        assets: [{ assetTypeId: 'at-fixed', name: '定期', amount: 0 }],
      },
    ];
    render(<InstitutionPanel items={items} totalAssets={1000} />);

    expect(screen.getAllByText('招商银行').length).toBeGreaterThan(0);
    expect(screen.queryByText('空机构')).not.toBeInTheDocument();
  });

  it('所有机构合计为 0 时显示空状态', () => {
    const items: InstitutionAssetSummary[] = [
      {
        institutionId: 'inst-zero',
        name: '空机构',
        total: 0,
        assets: [{ assetTypeId: 'at-fixed', name: '定期', amount: 0 }],
      },
    ];
    render(<InstitutionPanel items={items} totalAssets={0} />);

    expect(screen.getByText('暂无可展示的机构资产')).toBeInTheDocument();
    expect(screen.queryByText('空机构')).not.toBeInTheDocument();
  });

  it('负资产机构仍显示在列表中', () => {
    const items: InstitutionAssetSummary[] = [
      ...ITEMS,
      {
        institutionId: 'inst-2',
        name: '负债机构',
        total: -100,
        assets: [{ assetTypeId: 'at-fixed', name: '定期', amount: -100 }],
      },
    ];
    render(<InstitutionPanel items={items} totalAssets={900} />);

    expect(screen.getAllByText('负债机构').length).toBeGreaterThan(0);
  });

  it('负资产显示在列表但不会进入占比图', () => {
    const items: InstitutionAssetSummary[] = [
      ...ITEMS,
      {
        institutionId: 'inst-2',
        name: '负债机构',
        total: -100,
        assets: [{ assetTypeId: 'at-fixed', name: '定期', amount: -100 }],
      },
    ];
    render(<InstitutionDonut items={items} />);

    expect(screen.queryByText('负债机构')).not.toBeInTheDocument();
    expect(screen.getByText('招商银行')).toBeInTheDocument();
  });
});
