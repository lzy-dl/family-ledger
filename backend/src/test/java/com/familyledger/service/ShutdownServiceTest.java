package com.familyledger.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 退出服务：开关、延迟执行、重复请求只生效一次。 */
class ShutdownServiceTest {

    @Test
    @DisplayName("禁用时不启动退出线程")
    void disabledDoesNotRun() throws InterruptedException {
        AtomicInteger count = new AtomicInteger();
        ShutdownService service = new ShutdownService(false, 0, count::incrementAndGet);

        assertThat(service.requestShutdown()).isFalse();
        Thread.sleep(80);

        assertThat(count).hasValue(0);
    }

    @Test
    @DisplayName("启用时执行一次退出动作，重复请求不再执行")
    void enabledRunsOnce() throws InterruptedException {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicInteger count = new AtomicInteger();
        ShutdownService service = new ShutdownService(true, 0, () -> {
            count.incrementAndGet();
            latch.countDown();
        });

        assertThat(service.requestShutdown()).isTrue();
        assertThat(latch.await(2, TimeUnit.SECONDS)).isTrue();
        assertThat(service.requestShutdown()).isFalse();
        Thread.sleep(80);

        assertThat(count).hasValue(1);
    }
}
