package com.familyledger.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 新增 / 修改收入的请求体；institutionId 为空表示未分配。 */
public record IncomeRequest(
        String memberId,
        String institutionId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {

    /** 兼容旧测试/旧调用：没有金融机构。 */
    public IncomeRequest(
            String memberId,
            String assetTypeId,
            BigDecimal amount,
            LocalDate date,
            String note) {
        this(memberId, null, assetTypeId, amount, date, note);
    }
}
