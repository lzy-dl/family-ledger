package com.familyledger.service;

import java.util.Objects;
import java.util.concurrent.atomic.AtomicBoolean;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * 退出服务：收到本机退出请求后延迟关闭 JVM，让 HTTP 响应先返回。
 * 测试环境通过 ledger.exit.enabled=false 禁用真实退出。
 */
@Service
public class ShutdownService {

    private final boolean enabled;
    private final long delayMs;
    private final Runnable exitAction;
    private final AtomicBoolean requested = new AtomicBoolean(false);

    @Autowired
    public ShutdownService(
            @Value("${ledger.exit.enabled:true}") boolean enabled,
            @Value("${ledger.exit.delay-ms:800}") long delayMs) {
        this(enabled, delayMs, () -> System.exit(0));
    }

    ShutdownService(boolean enabled, long delayMs, Runnable exitAction) {
        this.enabled = enabled;
        this.delayMs = Math.max(0L, delayMs);
        this.exitAction = Objects.requireNonNull(exitAction, "exitAction");
    }

    /** @return true 表示本次请求触发了退出线程；重复请求返回 false。 */
    public boolean requestShutdown() {
        if (!enabled || !requested.compareAndSet(false, true)) {
            return false;
        }
        Thread thread = new Thread(() -> {
            try {
                Thread.sleep(delayMs);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            }
            exitAction.run();
        }, "family-ledger-shutdown");
        thread.setDaemon(false);
        thread.start();
        return true;
    }
}
