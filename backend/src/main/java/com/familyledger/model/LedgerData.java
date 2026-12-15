package com.familyledger.model;

import java.util.List;
import java.util.Objects;

/**
 * 落盘的全部数据（data/ledger.json 的根对象）。
 * 读取时对 null 列表与 null 元素做宽容处理，避免脏文件让整个程序无法启动。
 *
 * <p>institutions 是后加字段；旧文件没有该字段时按空列表处理，
 * 旧记录/期初余额的 institutionId 为 null，统计时归入“未分配”。</p>
 */
public record LedgerData(
        List<Member> members,
        List<Institution> institutions,
        List<AssetType> assetTypes,
        List<ExpenseType> expenseTypes,
        List<IncomeRecord> incomes,
        List<ExpenseRecord> expenses,
        List<OpeningBalance> openingBalances) {

    public LedgerData {
        members = clean(members);
        institutions = clean(institutions);
        assetTypes = clean(assetTypes);
        expenseTypes = clean(expenseTypes);
        incomes = clean(incomes);
        expenses = clean(expenses);
        openingBalances = clean(openingBalances);
    }

    /** 兼容旧测试/旧调用：没有金融机构维度。 */
    public LedgerData(
            List<Member> members,
            List<AssetType> assetTypes,
            List<ExpenseType> expenseTypes,
            List<IncomeRecord> incomes,
            List<ExpenseRecord> expenses,
            List<OpeningBalance> openingBalances) {
        this(members, List.of(), assetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    private static <T> List<T> clean(List<T> source) {
        if (source == null) {
            return List.of();
        }
        return source.stream().filter(Objects::nonNull).toList();
    }

    public static LedgerData empty() {
        return new LedgerData(null, null, null, null, null, null, null);
    }

    public LedgerData withMembers(List<Member> newMembers) {
        return new LedgerData(newMembers, institutions, assetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withInstitutions(List<Institution> newInstitutions) {
        return new LedgerData(members, newInstitutions, assetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withAssetTypes(List<AssetType> newAssetTypes) {
        return new LedgerData(members, institutions, newAssetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withExpenseTypes(List<ExpenseType> newExpenseTypes) {
        return new LedgerData(members, institutions, assetTypes, newExpenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withIncomes(List<IncomeRecord> newIncomes) {
        return new LedgerData(members, institutions, assetTypes, expenseTypes, newIncomes, expenses, openingBalances);
    }

    public LedgerData withExpenses(List<ExpenseRecord> newExpenses) {
        return new LedgerData(members, institutions, assetTypes, expenseTypes, incomes, newExpenses, openingBalances);
    }

    public LedgerData withOpeningBalances(List<OpeningBalance> newOpeningBalances) {
        return new LedgerData(members, institutions, assetTypes, expenseTypes, incomes, expenses, newOpeningBalances);
    }
}
