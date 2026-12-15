package com.familyledger.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.familyledger.dto.AssetCard;
import com.familyledger.dto.ExpenseBreakdown;
import com.familyledger.dto.ExpenseCategoryAmount;
import com.familyledger.dto.HomeSummary;
import com.familyledger.dto.InstitutionAssetSummary;
import com.familyledger.error.BadRequestException;
import com.familyledger.model.AssetType;
import com.familyledger.model.ExpenseRecord;
import com.familyledger.model.ExpenseType;
import com.familyledger.model.IncomeRecord;
import com.familyledger.model.Institution;
import com.familyledger.model.LedgerData;
import com.familyledger.model.Member;
import com.familyledger.model.OpeningBalance;

/** 主页统计：资产口径、自然月边界、跨年、分类汇总、空值与脏数据。 */
class StatisticsServiceTest {

    /** 固定“今天”为 2026-12-15（上海时区）。 */
    private static final Clock CLOCK = Clock.fixed(
            Instant.parse("2026-12-15T04:00:00Z"), ZoneId.of("Asia/Shanghai"));

    private static final AssetType FIXED = new AssetType("at-fixed", "定期", true, 1);
    private static final AssetType DEMAND = new AssetType("at-demand", "活期", true, 2);
    private static final AssetType WEALTH = new AssetType("at-wealth", "理财产品", true, 3);
    private static final ExpenseType FOOD = new ExpenseType("et-food", "日常吃饭", true, 1);
    private static final ExpenseType TRANSPORT = new ExpenseType("et-transport", "交通出行", true, 2);
    private static final ExpenseType UNUSED = new ExpenseType("et-unused", "零支出类型", true, 3);

    private final StatisticsService statistics = new StatisticsService(CLOCK);

    private static LedgerData base() {
        return new LedgerData(
                List.of(new Member("m-1", "成员A", "本人")),
                List.of(DEMAND, FIXED, WEALTH),
                List.of(TRANSPORT, FOOD, UNUSED),
                List.of(), List.of(), List.of());
    }

    private static IncomeRecord income(String assetTypeId, String amount, LocalDate date) {
        return new IncomeRecord("in-" + System.nanoTime(), "m-1", assetTypeId,
                new BigDecimal(amount), date, null);
    }

    private static ExpenseRecord expense(String expenseTypeId, String assetTypeId, String amount, LocalDate date) {
        return new ExpenseRecord("ex-" + System.nanoTime(), "m-1", expenseTypeId, assetTypeId,
                new BigDecimal(amount), date, null);
    }

    @Test
    @DisplayName("空账本：总资产与本月收支为 0，三张资产卡按 order 排列")
    void emptyLedger() {
        HomeSummary summary = statistics.summary(base(), null);

        assertThat(summary.month()).isEqualTo("2026-12");
        assertThat(summary.monthStart()).isEqualTo("2026-12-01");
        assertThat(summary.monthEnd()).isEqualTo("2026-12-15");
        assertThat(summary.totalAssets()).isEqualByComparingTo("0.00");
        assertThat(summary.assetCards()).extracting(AssetCard::name)
                .containsExactly("定期", "活期", "理财产品");
        assertThat(summary.assetCards()).allMatch(card -> card.amount().signum() == 0);
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("0.00");
        assertThat(summary.monthlyExpense()).isEqualByComparingTo("0.00");
        assertThat(summary.net()).isEqualByComparingTo("0.00");
        assertThat(summary.expenseByType()).isEmpty();
        assertThat(summary.memberCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("本月收入：计入总资产和本月收入")
    void currentMonthIncome() {
        LedgerData data = base().withIncomes(List.of(
                income("at-fixed", "1000.00", LocalDate.of(2026, 12, 1)),
                income("at-demand", "500.00", LocalDate.of(2026, 12, 15))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.totalAssets()).isEqualByComparingTo("1500.00");
        assertThat(summary.assetCards().get(0).amount()).isEqualByComparingTo("1000.00");
        assertThat(summary.assetCards().get(1).amount()).isEqualByComparingTo("500.00");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("1500.00");
    }

    @Test
    @DisplayName("支出从指定资产类型扣减，总资产同步减少")
    void expenseDeductsChosenAssetType() {
        LedgerData data = base()
                .withIncomes(List.of(income("at-fixed", "1000.00", LocalDate.of(2026, 12, 1))))
                .withExpenses(List.of(expense("et-food", "at-demand", "200.00", LocalDate.of(2026, 12, 2))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.assetCards().get(0).amount()).isEqualByComparingTo("1000.00");
        assertThat(summary.assetCards().get(1).amount()).isEqualByComparingTo("-200.00");
        assertThat(summary.totalAssets()).isEqualByComparingTo("800.00");
    }

    @Test
    @DisplayName("期初余额只进资产，不进本月收入")
    void openingBalanceNotIncome() {
        LedgerData data = base().withOpeningBalances(List.of(
                new OpeningBalance("m-1", "at-fixed", new BigDecimal("5000.00"))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.totalAssets()).isEqualByComparingTo("5000.00");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("0.00");
        assertThat(summary.net()).isEqualByComparingTo("0.00");
    }

    @Test
    @DisplayName("历史月份的收入计入资产，但不计入本月收入")
    void pastIncomeCountsAssetOnly() {
        LedgerData data = base().withIncomes(List.of(
                income("at-fixed", "100.00", LocalDate.of(2026, 11, 20)),
                income("at-fixed", "50.00", LocalDate.of(2026, 12, 1))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.totalAssets()).isEqualByComparingTo("150.00");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("50.00");
    }

    @Test
    @DisplayName("本月边界：12-01 与 12-15 计入，12-16 与 11-30 不计入")
    void currentMonthBoundaries() {
        LedgerData data = base().withIncomes(List.of(
                income("at-fixed", "10.00", LocalDate.of(2026, 12, 1)),
                income("at-fixed", "10.00", LocalDate.of(2026, 12, 15)),
                income("at-fixed", "10.00", LocalDate.of(2026, 12, 16)),
                income("at-fixed", "10.00", LocalDate.of(2026, 11, 30))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.monthlyIncome()).isEqualByComparingTo("20.00");
        assertThat(summary.totalAssets()).isEqualByComparingTo("40.00");
    }

    @Test
    @DisplayName("查询历史月份：整月区间，月末记录计入、下月 1 日不计入")
    void pastMonthSummary() {
        LedgerData data = base().withIncomes(List.of(
                income("at-fixed", "100.00", LocalDate.of(2026, 11, 30)),
                income("at-fixed", "50.00", LocalDate.of(2026, 12, 1))));

        HomeSummary summary = statistics.summary(data, "2026-11");

        assertThat(summary.month()).isEqualTo("2026-11");
        assertThat(summary.monthEnd()).isEqualTo("2026-11-30");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("100.00");
        assertThat(summary.totalAssets()).isEqualByComparingTo("150.00");
    }

    @Test
    @DisplayName("查询未来月份：本月收支为 0，区间为空")
    void futureMonthSummary() {
        LedgerData data = base().withIncomes(List.of(income("at-fixed", "100.00", LocalDate.of(2026, 12, 1))));

        HomeSummary summary = statistics.summary(data, "2027-01");

        assertThat(summary.month()).isEqualTo("2027-01");
        assertThat(summary.monthEnd()).isEqualTo("2026-12-31");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("0.00");
        assertThat(summary.monthlyExpense()).isEqualByComparingTo("0.00");
        assertThat(summary.expenseByType()).isEmpty();
    }

    @Test
    @DisplayName("非法月份格式：抛出 400")
    void invalidMonth() {
        assertThatThrownBy(() -> statistics.summary(base(), "2026-13"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("YYYY-MM");
        assertThatThrownBy(() -> statistics.summary(base(), "abc"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("支出柱状图：按类型汇总、降序排列、零支出类型不出现")
    void expenseChartGroupsAndSorts() {
        LedgerData data = base()
                .withIncomes(List.of(income("at-fixed", "100.00", LocalDate.of(2026, 12, 1))))
                .withExpenses(List.of(
                        expense("et-food", "at-demand", "30.00", LocalDate.of(2026, 12, 1)),
                        expense("et-transport", "at-demand", "10.00", LocalDate.of(2026, 12, 2)),
                        expense("et-food", "at-demand", "20.00", LocalDate.of(2026, 12, 3))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.expenseByType()).extracting(ExpenseCategoryAmount::name)
                .containsExactly("日常吃饭", "交通出行");
        assertThat(summary.expenseByType().get(0).amount()).isEqualByComparingTo("50.00");
        assertThat(summary.expenseByType().get(1).amount()).isEqualByComparingTo("10.00");
        assertThat(summary.monthlyExpense()).isEqualByComparingTo("60.00");
        assertThat(summary.net()).isEqualByComparingTo("40.00");
    }

    @Test
    @DisplayName("支出大于收入时净结余为负数")
    void negativeNet() {
        LedgerData data = base()
                .withIncomes(List.of(income("at-fixed", "10.00", LocalDate.of(2026, 12, 1))))
                .withExpenses(List.of(expense("et-food", "at-demand", "30.00", LocalDate.of(2026, 12, 1))));

        assertThat(statistics.summary(data, null).net()).isEqualByComparingTo("-20.00");
    }

    @Test
    @DisplayName("脏数据：日期或金额为 null 的记录被忽略，不抛异常")
    void nullRecordsIgnored() {
        LedgerData data = base()
                .withIncomes(List.of(new IncomeRecord("in-bad", "m-1", "at-fixed", null, null, null)))
                .withExpenses(List.of(new ExpenseRecord("ex-bad", "m-1", "et-food", "at-demand",
                        new BigDecimal("10.00"), null, null)));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.totalAssets()).isEqualByComparingTo("0.00");
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("0.00");
        assertThat(summary.monthlyExpense()).isEqualByComparingTo("0.00");
        assertThat(summary.expenseByType()).isEmpty();
    }

    @Test
    @DisplayName("未知资产类型的收入：不计入资产卡，但计入本月收入")
    void unknownAssetTypeIgnoredInCards() {
        LedgerData data = base()
                .withIncomes(List.of(income("at-unknown", "100.00", LocalDate.of(2026, 12, 1))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.totalAssets()).isEqualByComparingTo("0.00");
        assertThat(summary.assetCards()).allMatch(card -> card.amount().signum() == 0);
        assertThat(summary.monthlyIncome()).isEqualByComparingTo("100.00");
    }

    @Test
    @DisplayName("未知支出类型：计入本月支出与净结余，但不出现在柱状图")
    void unknownExpenseTypeNotInChart() {
        LedgerData data = base().withExpenses(List.of(
                expense("et-unknown", "at-demand", "30.00", LocalDate.of(2026, 12, 1))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.monthlyExpense()).isEqualByComparingTo("30.00");
        assertThat(summary.expenseByType()).isEmpty();
    }

    @Test
    @DisplayName("金融机构：按机构汇总资产，NULL/未知机构归未分配，机构合计=总资产")
    void institutionBreakdown() {
        Institution bank = new Institution("inst-bank", "招商银行", 1);
        Institution broker = new Institution("inst-broker", "券商", 2);
        LedgerData data = new LedgerData(
                List.of(new Member("m-1", "成员A", "本人")),
                List.of(bank, broker),
                List.of(DEMAND, FIXED, WEALTH),
                List.of(FOOD),
                List.of(
                        new IncomeRecord("in-1", "m-1", "inst-bank", "at-fixed",
                                new BigDecimal("1000.00"), LocalDate.of(2026, 12, 1), null),
                        new IncomeRecord("in-2", "m-1", null, "at-demand",
                                new BigDecimal("200.00"), LocalDate.of(2026, 12, 1), null),
                        new IncomeRecord("in-3", "m-1", "inst-unknown", "at-demand",
                                new BigDecimal("50.00"), LocalDate.of(2026, 12, 1), null)),
                List.of(new ExpenseRecord("ex-1", "m-1", "inst-bank", "et-food", "at-demand",
                        new BigDecimal("100.00"), LocalDate.of(2026, 12, 2), null)),
                List.of(
                        new OpeningBalance("m-1", "inst-bank", "at-fixed", new BigDecimal("5000.00")),
                        new OpeningBalance("m-1", null, "at-demand", new BigDecimal("300.00"))));

        HomeSummary summary = statistics.summary(data, null);

        assertThat(summary.institutions()).extracting(InstitutionAssetSummary::name)
                .containsExactly("招商银行", "券商", "未分配");
        assertThat(summary.institutions().get(0).total()).isEqualByComparingTo("5900.00");
        assertThat(summary.institutions().get(0).assets())
                .extracting(AssetCard::name, AssetCard::amount)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple("定期", new BigDecimal("6000.00")),
                        org.assertj.core.groups.Tuple.tuple("活期", new BigDecimal("-100.00")),
                        org.assertj.core.groups.Tuple.tuple("理财产品", new BigDecimal("0.00")));
        assertThat(summary.institutions().get(1).total()).isEqualByComparingTo("0.00");
        assertThat(summary.institutions().get(2).total()).isEqualByComparingTo("550.00");

        BigDecimal institutionTotal = summary.institutions().stream()
                .map(InstitutionAssetSummary::total)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertThat(institutionTotal).isEqualByComparingTo(summary.totalAssets());
    }

    @Test
    @DisplayName("支出占比：年/月/日区间、类型排序与参数校验")
    void expenseBreakdownByPeriod() {
        LedgerData data = base().withExpenses(List.of(
                expense("et-food", "at-demand", "30.00", LocalDate.of(2026, 12, 1)),
                expense("et-transport", "at-demand", "10.00", LocalDate.of(2026, 12, 15)),
                expense("et-food", "at-demand", "100.00", LocalDate.of(2026, 11, 30))));

        ExpenseBreakdown day = statistics.expenseBreakdown(data, "day", null);
        assertThat(day.label()).isEqualTo("2026年12月15日");
        assertThat(day.total()).isEqualByComparingTo("10.00");
        assertThat(day.categories()).extracting(ExpenseCategoryAmount::name)
                .containsExactly("交通出行");

        ExpenseBreakdown customDay = statistics.expenseBreakdown(data, "day", "2026-12-01");
        assertThat(customDay.total()).isEqualByComparingTo("30.00");

        ExpenseBreakdown month = statistics.expenseBreakdown(data, "month", null);
        assertThat(month.label()).isEqualTo("2026年12月");
        assertThat(month.total()).isEqualByComparingTo("40.00");
        assertThat(month.categories()).extracting(ExpenseCategoryAmount::name)
                .containsExactly("日常吃饭", "交通出行");
        assertThat(month.categories().get(0).amount()).isEqualByComparingTo("30.00");

        ExpenseBreakdown year = statistics.expenseBreakdown(data, "year", null);
        assertThat(year.label()).isEqualTo("2026年");
        assertThat(year.start()).isEqualTo("2026-01-01");
        assertThat(year.end()).isEqualTo("2026-12-15");
        assertThat(year.total()).isEqualByComparingTo("140.00");
        assertThat(year.categories().get(0).amount()).isEqualByComparingTo("130.00");

        assertThatThrownBy(() -> statistics.expenseBreakdown(data, "week", null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> statistics.expenseBreakdown(data, "day", "2026-13-40"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("资产卡顺序由 order 决定，与输入顺序无关")
    void cardOrderFollowsTypeOrder() {
        LedgerData data = new LedgerData(
                List.of(),
                List.of(WEALTH, FIXED, DEMAND),
                List.of(),
                List.of(), List.of(), List.of());

        assertThat(statistics.summary(data, null).assetCards()).extracting(AssetCard::name)
                .containsExactly("定期", "活期", "理财产品");
    }

    @Test
    @DisplayName("成员数量正确统计")
    void memberCount() {
        LedgerData data = new LedgerData(
                List.of(new Member("m-1", "成员A", "本人"), new Member("m-2", "成员B", "配偶")),
                List.of(), List.of(), List.of(), List.of(), List.of());

        assertThat(statistics.summary(data, null).memberCount()).isEqualTo(2);
    }
}
