package com.familyledger.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** 登录凭证：只存 bcrypt 哈希，绝不明文落盘。 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record AuthCredentials(
        String username,
        String passwordHash,
        boolean mustSetCredentials,
        String updatedAt) {

    public boolean initialized() {
        return username != null && !username.isBlank();
    }
}
