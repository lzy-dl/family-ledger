package com.familyledger.error;

/** 登录失败：用户名/密码错误。 */
public class UnauthorizedException extends RuntimeException {

    public UnauthorizedException(String message) {
        super(message);
    }
}
