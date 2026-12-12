package com.familyledger.model;

/**
 * 资产类型（定期 / 活期 / 理财产品 / 自定义）。
 * 收入与支出扣减共用同一套资产类型；builtIn 为真的类型不允许删除。
 */
public record AssetType(String id, String name, boolean builtIn, int order) {
}
