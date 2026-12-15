package com.familyledger.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;

import com.familyledger.error.BadRequestException;

/** 统一的入参校验规则：空值、长度、金额精度与范围、日期范围。 */
public final class Validators {

    /** 单笔金额上限：999,999,999,999.99。 */
    public static final BigDecimal MAX_AMOUNT = new BigDecimal("999999999999.99");

    public static final int MAX_TEXT_LENGTH = 20;
    public static final int MAX_NOTE_LENGTH = 100;

    private static final LocalDate MIN_DATE = LocalDate.of(1970, 1, 1);
    private static final LocalDate MAX_DATE = LocalDate.of(2100, 12, 31);

    private Validators() {
    }

    public static String text(String value, String label) {
        return text(value, label, MAX_TEXT_LENGTH);
    }

    public static String text(String value, String label, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException(label + "不能为空");
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw new BadRequestException(label + "不能超过 " + maxLength + " 个字符");
        }
        return trimmed;
    }

    public static String reference(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException(label + "不能为空");
        }
        return value.trim();
    }

    /** 可选引用：空值返回 null，用于“未分配金融机构”。 */
    public static String optionalReference(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * 金额校验。
     *
     * @param positiveOnly true 表示必须大于 0（收入/支出），false 表示允许 0（期初余额）
     */
    public static BigDecimal amount(BigDecimal value, String label, boolean positiveOnly) {
        if (value == null) {
            throw new BadRequestException(label + "不能为空");
        }
        if (value.signum() < 0) {
            throw new BadRequestException(label + "不能为负数");
        }
        if (positiveOnly && value.signum() == 0) {
            throw new BadRequestException(label + "必须大于 0");
        }
        if (value.stripTrailingZeros().scale() > 2) {
            throw new BadRequestException(label + "最多保留两位小数");
        }
        if (value.compareTo(MAX_AMOUNT) > 0) {
            throw new BadRequestException(label + "超出上限 " + MAX_AMOUNT.toPlainString());
        }
        return value.setScale(2, RoundingMode.UNNECESSARY);
    }

    public static LocalDate date(LocalDate value, String label) {
        if (value == null) {
            throw new BadRequestException(label + "不能为空");
        }
        if (value.isBefore(MIN_DATE) || value.isAfter(MAX_DATE)) {
            throw new BadRequestException(label + "必须在 1970-01-01 至 2100-12-31 之间");
        }
        return value;
    }

    public static String note(String value) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        if (trimmed.length() > MAX_NOTE_LENGTH) {
            throw new BadRequestException("备注不能超过 " + MAX_NOTE_LENGTH + " 个字符");
        }
        return trimmed;
    }

    /** 解析 YYYY-MM；空值返回 null，格式错误抛出 400。 */
    public static YearMonth month(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return YearMonth.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("月份格式应为 YYYY-MM，例如 2026-12");
        }
    }
}
