package com.familyledger.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 一笔收入：把钱记入某成员的某个资产类型。 */
public record IncomeRecord(
        String id,
        String memberId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {
}
