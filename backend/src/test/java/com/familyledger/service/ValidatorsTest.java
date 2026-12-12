package com.familyledger.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.familyledger.error.BadRequestException;

/** 校验器：空值、边界长度、金额精度、金额上下限、日期边界、备注、月份格式。 */
class ValidatorsTest {

    @Test
    @DisplayName("文本：null / 空白 / 超长 被拒绝，首尾空格被裁剪")
    void textRules() {
        assertThatThrownBy(() -> Validators.text(null, "名称"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为空");
        assertThatThrownBy(() -> Validators.text("   ", "名称"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为空");
        assertThatThrownBy(() -> Validators.text("a".repeat(21), "名称"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能超过 20 个字符");
        assertThat(Validators.text(" 成员A ", "名称")).isEqualTo("成员A");
        assertThat(Validators.text("a".repeat(20), "名称")).hasSize(20);
    }

    @Test
    @DisplayName("引用 ID：null 与空白被拒绝，正常值去空格")
    void referenceRules() {
        assertThatThrownBy(() -> Validators.reference(null, "成员"))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> Validators.reference("  ", "成员"))
                .isInstanceOf(BadRequestException.class);
        assertThat(Validators.reference(" m-1 ", "成员")).isEqualTo("m-1");
    }

    @Test
    @DisplayName("金额：null / 负数 / 零 / 三位小数 / 超上限 被拒绝")
    void amountRejected() {
        assertThatThrownBy(() -> Validators.amount(null, "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为空");
        assertThatThrownBy(() -> Validators.amount(new BigDecimal("-0.01"), "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为负数");
        assertThatThrownBy(() -> Validators.amount(BigDecimal.ZERO, "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("必须大于 0");
        assertThatThrownBy(() -> Validators.amount(new BigDecimal("1.234"), "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("两位小数");
        assertThatThrownBy(() -> Validators.amount(new BigDecimal("1000000000000.00"), "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("超出上限");
        assertThatThrownBy(() -> Validators.amount(new BigDecimal("0.001"), "金额", true))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("两位小数");
    }

    @Test
    @DisplayName("金额边界：上限值、两位小数、尾随零、零（期初允许）都通过")
    void amountAccepted() {
        assertThat(Validators.amount(Validators.MAX_AMOUNT, "金额", true))
                .isEqualByComparingTo("999999999999.99");
        assertThat(Validators.amount(new BigDecimal("0.01"), "金额", true))
                .isEqualByComparingTo("0.01");
        assertThat(Validators.amount(new BigDecimal("100.000"), "金额", true))
                .isEqualByComparingTo("100.00");
        assertThat(Validators.amount(new BigDecimal("100.1"), "金额", true))
                .isEqualByComparingTo("100.10");
        assertThat(Validators.amount(BigDecimal.ZERO, "期初余额", false))
                .isEqualByComparingTo("0.00");
    }

    @Test
    @DisplayName("日期：null / 早于 1970 / 晚于 2100 被拒绝，边界日通过")
    void dateRules() {
        assertThatThrownBy(() -> Validators.date(null, "日期"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为空");
        assertThatThrownBy(() -> Validators.date(LocalDate.of(1969, 12, 31), "日期"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("1970-01-01");
        assertThatThrownBy(() -> Validators.date(LocalDate.of(2101, 1, 1), "日期"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("2100-12-31");
        assertThat(Validators.date(LocalDate.of(1970, 1, 1), "日期")).isEqualTo(LocalDate.of(1970, 1, 1));
        assertThat(Validators.date(LocalDate.of(2100, 12, 31), "日期")).isEqualTo(LocalDate.of(2100, 12, 31));
    }

    @Test
    @DisplayName("备注：null 转为空串，超长 100 被拒绝，首尾空格裁剪")
    void noteRules() {
        assertThat(Validators.note(null)).isEmpty();
        assertThat(Validators.note("  工资  ")).isEqualTo("工资");
        assertThat(Validators.note("a".repeat(100))).hasSize(100);
        assertThatThrownBy(() -> Validators.note("a".repeat(101)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("100");
    }

    @Test
    @DisplayName("月份：空值返回 null，合法月份解析成功，非法格式 400")
    void monthRules() {
        assertThat(Validators.month(null)).isNull();
        assertThat(Validators.month("  ")).isNull();
        assertThat(Validators.month("2026-12")).isEqualTo(YearMonth.of(2026, 12));
        assertThatThrownBy(() -> Validators.month("2026-13"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("YYYY-MM");
        assertThatThrownBy(() -> Validators.month("2026/12"))
                .isInstanceOf(BadRequestException.class);
    }
}
