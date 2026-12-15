package com.familyledger.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 一笔支出：从某成员的某个金融机构 / 资产类型里扣减。institutionId 可为空（未分配）。 */
public record ExpenseRecord(
        String id,
        String memberId,
        String institutionId,
        String expenseTypeId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {

    /** 兼容旧数据/旧测试：没有金融机构。 */
    public ExpenseRecord(
            String id,
            String memberId,
            String expenseTypeId,
            String assetTypeId,
            BigDecimal amount,
            LocalDate date,
            String note) {
        this(id, memberId, null, expenseTypeId, assetTypeId, amount, date, note);
    }
}
