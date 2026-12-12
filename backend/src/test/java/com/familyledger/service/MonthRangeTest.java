package com.familyledger.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 月份区间：当前月截到今天、历史月整月、未来月为空、闰年 2 月。 */
class MonthRangeTest {

    @Test
    @DisplayName("当前自然月：1 日到今天，明天与上月最后一天不在区间内")
    void currentMonth() {
        LocalDate today = LocalDate.of(2026, 12, 15);
        MonthRange range = MonthRange.forMonth(YearMonth.of(2026, 12), today);

        assertThat(range.start()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(range.end()).isEqualTo(today);
        assertThat(range.contains(LocalDate.of(2026, 12, 1))).isTrue();
        assertThat(range.contains(today)).isTrue();
        assertThat(range.contains(LocalDate.of(2026, 12, 16))).isFalse();
        assertThat(range.contains(LocalDate.of(2026, 11, 30))).isFalse();
    }

    @Test
    @DisplayName("历史月份：整月区间，包含月末最后一天")
    void pastMonth() {
        MonthRange range = MonthRange.forMonth(YearMonth.of(2026, 11), LocalDate.of(2026, 12, 15));

        assertThat(range.start()).isEqualTo(LocalDate.of(2026, 11, 1));
        assertThat(range.end()).isEqualTo(LocalDate.of(2026, 11, 30));
        assertThat(range.contains(LocalDate.of(2026, 11, 30))).isTrue();
        assertThat(range.contains(LocalDate.of(2026, 12, 1))).isFalse();
    }

    @Test
    @DisplayName("闰年 2 月：区间到 29 日")
    void leapFebruary() {
        MonthRange range = MonthRange.forMonth(YearMonth.of(2024, 2), LocalDate.of(2024, 3, 10));

        assertThat(range.end()).isEqualTo(LocalDate.of(2024, 2, 29));
        assertThat(range.contains(LocalDate.of(2024, 2, 29))).isTrue();
    }

    @Test
    @DisplayName("未来月份：空区间，任何日期都不包含")
    void futureMonthIsEmpty() {
        MonthRange range = MonthRange.forMonth(YearMonth.of(2027, 1), LocalDate.of(2026, 12, 15));

        assertThat(range.end()).isBefore(range.start());
        assertThat(range.contains(LocalDate.of(2026, 12, 15))).isFalse();
        assertThat(range.contains(LocalDate.of(2027, 1, 1))).isFalse();
    }

    @Test
    @DisplayName("跨年：1 月 1 日时上一年 12 月 31 日不属于本月")
    void yearBoundary() {
        MonthRange range = MonthRange.forMonth(YearMonth.of(2027, 1), LocalDate.of(2027, 1, 1));

        assertThat(range.start()).isEqualTo(LocalDate.of(2027, 1, 1));
        assertThat(range.end()).isEqualTo(LocalDate.of(2027, 1, 1));
        assertThat(range.contains(LocalDate.of(2026, 12, 31))).isFalse();
    }

    @Test
    @DisplayName("null 日期不属于任何区间")
    void nullDateNotContained() {
        MonthRange range = MonthRange.forMonth(YearMonth.of(2026, 12), LocalDate.of(2026, 12, 15));

        assertThat(range.contains(null)).isFalse();
    }
}
