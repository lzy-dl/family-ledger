package com.familyledger.model;

/** 金融机构（银行、券商等），全局可自定义；不设内置项。 */
public record Institution(String id, String name, int order) {
}
