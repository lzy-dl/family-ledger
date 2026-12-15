package com.familyledger.dto;

import java.math.BigDecimal;
import java.util.List;

/** 主页某个金融机构的资产汇总；institutionId 为 null 表示“未分配”。 */
public record InstitutionAssetSummary(
        String institutionId,
        String name,
        BigDecimal total,
        List<AssetCard> assets) {
}
