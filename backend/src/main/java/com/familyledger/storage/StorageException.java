package com.familyledger.storage;

/** 数据文件读写失败（格式损坏、磁盘不可写、文件被占用等）。 */
public class StorageException extends RuntimeException {

    public StorageException(String message) {
        super(message);
    }

    public StorageException(String message, Throwable cause) {
        super(message, cause);
    }
}
