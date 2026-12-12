package com.familyledger.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 新增 / 修改支出的请求体。assetTypeId 为扣减的资产类型。 */
public record ExpenseRequest(
        String memberId,
        String expenseTypeId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {
}
