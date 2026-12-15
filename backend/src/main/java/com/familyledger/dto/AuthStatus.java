package com.familyledger.dto;

/** 登录页/路由守卫需要的状态。 */
public record AuthStatus(
        boolean initialized,
        boolean mustSetCredentials,
        boolean authenticated) {
}
