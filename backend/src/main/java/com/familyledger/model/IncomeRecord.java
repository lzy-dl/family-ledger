package com.familyledger.model;

import java.math.BigDecimal;
import java.time.LocalDate;

/** 一笔收入：把钱记入某成员的某个金融机构 / 资产类型。institutionId 可为空（未分配）。 */
public record IncomeRecord(
        String id,
        String memberId,
        String institutionId,
        String assetTypeId,
        BigDecimal amount,
        LocalDate date,
        String note) {

    /** 兼容旧数据/旧测试：没有金融机构。 */
    public IncomeRecord(
            String id,
            String memberId,
            String assetTypeId,
            BigDecimal amount,
            LocalDate date,
            String note) {
        this(id, memberId, null, assetTypeId, amount, date, note);
    }
}
