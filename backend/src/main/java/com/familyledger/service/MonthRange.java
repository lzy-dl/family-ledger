package com.familyledger.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Objects;

/**
 * 统计区间。当前自然月取「1 日 ~ 今天」，历史月份取整月，未来月份为空区间。
 */
public record MonthRange(LocalDate start, LocalDate end) {

    public MonthRange {
        Objects.requireNonNull(start, "start");
        Objects.requireNonNull(end, "end");
    }

    public static MonthRange forMonth(YearMonth target, LocalDate today) {
        Objects.requireNonNull(target, "target");
        Objects.requireNonNull(today, "today");
        YearMonth current = YearMonth.from(today);
        LocalDate first = target.atDay(1);
        if (target.isAfter(current)) {
            return new MonthRange(first, first.minusDays(1));
        }
        if (target.equals(current)) {
            return new MonthRange(first, today);
        }
        return new MonthRange(first, target.atEndOfMonth());
    }

    public boolean contains(LocalDate date) {
        return date != null && !date.isBefore(start) && !date.isAfter(end);
    }
}
