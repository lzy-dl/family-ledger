package com.familyledger.error;

/** 目标资源不存在（成员、类型、记录）。 */
public class NotFoundException extends RuntimeException {

    public NotFoundException(String message) {
        super(message);
    }
}
