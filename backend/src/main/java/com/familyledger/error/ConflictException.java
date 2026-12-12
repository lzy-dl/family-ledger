package com.familyledger.error;

/** 与现有数据冲突（重名、内置类型不可删、类型仍被引用）。 */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
