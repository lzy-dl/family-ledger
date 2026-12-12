package com.familyledger.dto;

import java.math.BigDecimal;

/** 设置期初余额的请求体。 */
public record OpeningBalanceRequest(String memberId, String assetTypeId, BigDecimal amount) {
}
