package com.familyledger;

import java.time.Clock;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class FamilyLedgerApplication {

    public static void main(String[] args) {
        SpringApplication.run(FamilyLedgerApplication.class, args);
    }

    /** 统一时钟，方便统计服务在测试中固定“今天”。 */
    @Bean
    public Clock clock() {
        return Clock.systemDefaultZone();
    }
}
