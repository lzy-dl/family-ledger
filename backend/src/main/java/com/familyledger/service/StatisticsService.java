package com.familyledger.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.stereotype.Service;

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
import com.familyledger.model.OpeningBalance;

/**
 * 主页统计：
 * <ul>
 *   <li>资产小计 = 期初余额 + 该类型全部收入 - 该类型全部支出扣减</li>
 *   <li>总资产 = 各资产小计之和</li>
 *   <li>本月收入 / 支出 = 当前自然月 1 日至今天的记录</li>
 *   <li>支出柱状图 = 本月按支出类型汇总</li>
 *   <li>金融机构视图 = 按机构 + 资产类型汇总；旧数据的 null/未知机构归入“未分配”</li>
 * </ul>
 */
@Service
public class StatisticsService {

    private static final String UNASSIGNED_KEY = "";
    private static final String UNASSIGNED_NAME = "未分配";

    private final Clock clock;

    public StatisticsService(Clock clock) {
        this.clock = clock;
    }

    public HomeSummary summary(LedgerData data, String monthParam) {
        LocalDate today = LocalDate.now(clock);
        YearMonth currentMonth = YearMonth.from(today);
        YearMonth target = parseMonth(monthParam, currentMonth);
        MonthRange range = MonthRange.forMonth(target, today);

        List<AssetType> assetTypes = data.assetTypes().stream()
                .sorted(Comparator.comparingInt(AssetType::order)
                        .thenComparing(t -> t.name() == null ? "" : t.name()))
                .toList();

        List<AssetCard> cards = assetTypes.stream()
                .map(type -> new AssetCard(type.id(), type.name(),
                        assetAmount(data, type.id()).setScale(2, RoundingMode.HALF_UP)))
                .toList();

        BigDecimal totalAssets = cards.stream()
                .map(AssetCard::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal monthlyIncome = data.incomes().stream()
                .filter(r -> r.amount() != null && r.date() != null && range.contains(r.date()))
                .map(IncomeRecord::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal monthlyExpense = data.expenses().stream()
                .filter(r -> r.amount() != null && r.date() != null && range.contains(r.date()))
                .map(ExpenseRecord::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        Map<String, BigDecimal> sums = new LinkedHashMap<>();
        data.expenses().stream()
                .filter(r -> r.amount() != null && r.date() != null && r.expenseTypeId() != null)
                .filter(r -> range.contains(r.date()))
                .forEach(r -> sums.merge(r.expenseTypeId(), r.amount(), BigDecimal::add));

        List<ExpenseCategoryAmount> expenseByType = data.expenseTypes().stream()
                .filter(t -> t.id() != null && sums.getOrDefault(t.id(), BigDecimal.ZERO).signum() > 0)
                .map(t -> new ExpenseCategoryAmount(t.id(), t.name(),
                        sums.get(t.id()).setScale(2, RoundingMode.HALF_UP)))
                .sorted(Comparator.comparing(ExpenseCategoryAmount::amount).reversed()
                        .thenComparing(c -> c.name() == null ? "" : c.name()))
                .toList();

        return new HomeSummary(
                target.toString(),
                range.start().toString(),
                range.end().toString(),
                totalAssets,
                cards,
                monthlyIncome,
                monthlyExpense,
                monthlyIncome.subtract(monthlyExpense).setScale(2, RoundingMode.HALF_UP),
                expenseByType,
                institutionSummaries(data, assetTypes),
                data.members().size());
    }

    /** 按年 / 月 / 日统计所有支出类型的金额与占比数据。 */
    public ExpenseBreakdown expenseBreakdown(LedgerData data, String periodParam, String dateParam) {
        LocalDate today = LocalDate.now(clock);
        LocalDate anchor = parseDate(dateParam, today);
        String period = normalizePeriod(periodParam);

        LocalDate start;
        LocalDate end;
        String label;
        if ("year".equals(period)) {
            start = LocalDate.of(anchor.getYear(), 1, 1);
            end = anchor;
            label = anchor.getYear() + "年";
        } else if ("day".equals(period)) {
            start = anchor;
            end = anchor;
            label = anchor.getYear() + "年" + anchor.getMonthValue() + "月" + anchor.getDayOfMonth() + "日";
        } else {
            YearMonth month = YearMonth.from(anchor);
            MonthRange range = MonthRange.forMonth(month, anchor);
            start = range.start();
            end = range.end();
            label = month.getYear() + "年" + month.getMonthValue() + "月";
        }

        Map<String, BigDecimal> sums = new LinkedHashMap<>();
        for (ExpenseRecord expense : data.expenses()) {
            if (expense.amount() == null || expense.date() == null
                    || expense.expenseTypeId() == null) {
                continue;
            }
            if (expense.date().isBefore(start) || expense.date().isAfter(end)) {
                continue;
            }
            sums.merge(expense.expenseTypeId(), expense.amount(), BigDecimal::add);
        }

        List<ExpenseCategoryAmount> categories = data.expenseTypes().stream()
                .filter(type -> type.id() != null)
                .filter(type -> sums.getOrDefault(type.id(), BigDecimal.ZERO).signum() > 0)
                .map(type -> new ExpenseCategoryAmount(type.id(), type.name(),
                        sums.get(type.id()).setScale(2, RoundingMode.HALF_UP)))
                .sorted(Comparator.comparing(ExpenseCategoryAmount::amount).reversed()
                        .thenComparing(c -> c.name() == null ? "" : c.name()))
                .toList();
        BigDecimal total = categories.stream()
                .map(ExpenseCategoryAmount::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        return new ExpenseBreakdown(period, label, start.toString(), end.toString(), total, categories);
    }

    private static List<InstitutionAssetSummary> institutionSummaries(
            LedgerData data, List<AssetType> assetTypes) {
        Map<String, Map<String, BigDecimal>> byInstitution = new LinkedHashMap<>();

        for (OpeningBalance balance : data.openingBalances()) {
            if (balance.amount() == null || balance.assetTypeId() == null) {
                continue;
            }
            addAmount(byInstitution, institutionKey(data, balance.institutionId()),
                    balance.assetTypeId(), balance.amount());
        }
        for (IncomeRecord income : data.incomes()) {
            if (income.amount() == null || income.date() == null || income.assetTypeId() == null) {
                continue;
            }
            addAmount(byInstitution, institutionKey(data, income.institutionId()),
                    income.assetTypeId(), income.amount());
        }
        for (ExpenseRecord expense : data.expenses()) {
            if (expense.amount() == null || expense.date() == null || expense.assetTypeId() == null) {
                continue;
            }
            addAmount(byInstitution, institutionKey(data, expense.institutionId()),
                    expense.assetTypeId(), expense.amount().negate());
        }

        List<InstitutionAssetSummary> summaries = new ArrayList<>();
        List<Institution> institutions = data.institutions().stream()
                .sorted(Comparator.comparingInt(Institution::order)
                        .thenComparing(i -> i.name() == null ? "" : i.name()))
                .toList();
        for (Institution institution : institutions) {
            summaries.add(summaryOf(institution.id(), institution.name(), assetTypes,
                    byInstitution.get(institution.id())));
        }
        if (byInstitution.containsKey(UNASSIGNED_KEY)) {
            summaries.add(summaryOf(null, UNASSIGNED_NAME, assetTypes,
                    byInstitution.get(UNASSIGNED_KEY)));
        }
        return List.copyOf(summaries);
    }

    private static InstitutionAssetSummary summaryOf(
            String id, String name, List<AssetType> assetTypes, Map<String, BigDecimal> amounts) {
        List<AssetCard> assets = assetTypes.stream()
                .map(type -> new AssetCard(type.id(), type.name(), amountOf(amounts, type.id())))
                .toList();
        BigDecimal total = assets.stream()
                .map(AssetCard::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        return new InstitutionAssetSummary(id, name, total, assets);
    }

    private static BigDecimal amountOf(Map<String, BigDecimal> amounts, String assetTypeId) {
        if (amounts == null || assetTypeId == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return amounts.getOrDefault(assetTypeId, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private static void addAmount(
            Map<String, Map<String, BigDecimal>> byInstitution,
            String institutionKey,
            String assetTypeId,
            BigDecimal amount) {
        byInstitution.computeIfAbsent(institutionKey, key -> new LinkedHashMap<>())
                .merge(assetTypeId, amount, BigDecimal::add);
    }

    /** null 或未知机构统一归入“未分配”，保证机构合计与总资产一致。 */
    private static String institutionKey(LedgerData data, String institutionId) {
        if (institutionId != null && data.institutions().stream()
                .anyMatch(institution -> Objects.equals(institution.id(), institutionId))) {
            return institutionId;
        }
        return UNASSIGNED_KEY;
    }

    private static BigDecimal assetAmount(LedgerData data, String assetTypeId) {
        BigDecimal opening = data.openingBalances().stream()
                .filter(b -> b.amount() != null && assetTypeId.equals(b.assetTypeId()))
                .map(OpeningBalance::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal income = data.incomes().stream()
                .filter(r -> r.amount() != null && r.date() != null && assetTypeId.equals(r.assetTypeId()))
                .map(IncomeRecord::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal expense = data.expenses().stream()
                .filter(r -> r.amount() != null && r.date() != null && assetTypeId.equals(r.assetTypeId()))
                .map(ExpenseRecord::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return opening.add(income).subtract(expense);
    }

    private static YearMonth parseMonth(String raw, YearMonth fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return YearMonth.parse(raw.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("月份格式应为 YYYY-MM，例如 2026-12");
        }
    }

    private static LocalDate parseDate(String raw, LocalDate fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return LocalDate.parse(raw.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("日期格式应为 YYYY-MM-DD，例如 2026-12-12");
        }
    }

    private static String normalizePeriod(String raw) {
        if (raw == null || raw.isBlank()) {
            return "month";
        }
        String period = raw.trim().toLowerCase();
        if (!period.equals("year") && !period.equals("month") && !period.equals("day")) {
            throw new BadRequestException("统计周期只支持 year、month、day");
        }
        return period;
    }
}
