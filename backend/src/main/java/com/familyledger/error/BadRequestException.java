package com.familyledger.error;

/** 请求参数不合法（空值、格式错误、超出范围）。 */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
