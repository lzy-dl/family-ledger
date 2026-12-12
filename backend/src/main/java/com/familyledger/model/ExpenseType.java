package com.familyledger.model;

/** 支出类型（日常吃饭 / 交通出行 / 房贷 ...），与资产类型互相独立。 */
public record ExpenseType(String id, String name, boolean builtIn, int order) {
}
