package com.familyledger.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 新增 / 修改支出的请求体；assetTypeId 为扣减的资产类型，institutionId 为空表示未分配。 */
public record ExpenseRequest(
        String memberId,
        String institutionId,
        String expenseTypeId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {

    /** 兼容旧测试/旧调用：没有金融机构。 */
    public ExpenseRequest(
            String memberId,
            String expenseTypeId,
            String assetTypeId,
            BigDecimal amount,
            LocalDate date,
            String note) {
        this(memberId, null, expenseTypeId, assetTypeId, amount, date, note);
    }
}
