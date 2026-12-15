package com.familyledger.dto;

import java.math.BigDecimal;

/** 设置期初余额的请求体；institutionId 为空表示未分配。 */
public record OpeningBalanceRequest(
        String memberId,
        String institutionId,
        String assetTypeId,
        BigDecimal amount) {

    /** 兼容旧测试/旧调用：没有金融机构。 */
    public OpeningBalanceRequest(String memberId, String assetTypeId, BigDecimal amount) {
        this(memberId, null, assetTypeId, amount);
    }
}
