package com.familyledger.model;

import java.math.BigDecimal;

/** 期初余额：按成员 + 金融机构 + 资产类型记录，只计入资产。 */
public record OpeningBalance(
        String memberId,
        String institutionId,
        String assetTypeId,
        BigDecimal amount) {

    /** 兼容旧数据/旧测试：没有金融机构。 */
    public OpeningBalance(String memberId, String assetTypeId, BigDecimal amount) {
        this(memberId, null, assetTypeId, amount);
    }
}
