package com.familyledger.dto;

import java.math.BigDecimal;
import java.util.List;

/** 支出类型占比统计（按年 / 月 / 日）。 */
public record ExpenseBreakdown(
        String period,
        String label,
        String start,
        String end,
        BigDecimal total,
        List<ExpenseCategoryAmount> categories) {
}
