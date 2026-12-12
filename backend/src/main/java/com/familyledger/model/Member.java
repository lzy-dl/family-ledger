package com.familyledger.model;

/** 家庭成员。id 由服务端生成，name/role 由用户维护。 */
public record Member(String id, String name, String role) {
}
