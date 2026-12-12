package com.familyledger.model;

import java.math.BigDecimal;

/** 期初余额：只计入资产总额，不计入当月收支。 */
public record OpeningBalance(String memberId, String assetTypeId, BigDecimal amount) {
}
