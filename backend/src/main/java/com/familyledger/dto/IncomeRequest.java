package com.familyledger.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 新增 / 修改收入的请求体。 */
public record IncomeRequest(
        String memberId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {
}
