package com.familyledger.dto;

import java.math.BigDecimal;
import java.util.List;

/** 主页汇总数据。 */
public record HomeSummary(
        String month,
        String monthStart,
        String monthEnd,
        BigDecimal totalAssets,
        List<AssetCard> assetCards,
        BigDecimal monthlyIncome,
        BigDecimal monthlyExpense,
        BigDecimal net,
        List<ExpenseCategoryAmount> expenseByType,
        List<InstitutionAssetSummary> institutions,
        int memberCount) {
}
