package com.familyledger.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 一笔支出：从某成员的某个资产类型里扣减。 */
public record ExpenseRecord(
        String id,
        String memberId,
        String expenseTypeId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {
}
