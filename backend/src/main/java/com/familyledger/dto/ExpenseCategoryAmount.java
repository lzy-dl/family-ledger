package com.familyledger.dto;

import java.math.BigDecimal;

/** 本月某个支出类型的合计。 */
public record ExpenseCategoryAmount(String expenseTypeId, String name, BigDecimal amount) {
}
