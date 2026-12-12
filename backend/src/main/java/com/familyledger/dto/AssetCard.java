package com.familyledger.dto;

import java.math.BigDecimal;

/** 主页顶部一张资产小计卡。 */
public record AssetCard(String assetTypeId, String name, BigDecimal amount) {
}
