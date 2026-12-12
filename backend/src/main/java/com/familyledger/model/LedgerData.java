package com.familyledger.model;

import java.util.List;
import java.util.Objects;

/**
 * 落盘的全部数据（data/ledger.json 的根对象）。
 * 读取时对 null 列表与 null 元素做宽容处理，避免脏文件让整个程序无法启动。
 */
public record LedgerData(
        List<Member> members,
        List<AssetType> assetTypes,
        List<ExpenseType> expenseTypes,
        List<IncomeRecord> incomes,
        List<ExpenseRecord> expenses,
        List<OpeningBalance> openingBalances) {

    public LedgerData {
        members = clean(members);
        assetTypes = clean(assetTypes);
        expenseTypes = clean(expenseTypes);
        incomes = clean(incomes);
        expenses = clean(expenses);
        openingBalances = clean(openingBalances);
    }

    private static <T> List<T> clean(List<T> source) {
        if (source == null) {
            return List.of();
        }
        return source.stream().filter(Objects::nonNull).toList();
    }

    public static LedgerData empty() {
        return new LedgerData(null, null, null, null, null, null);
    }

    public LedgerData withMembers(List<Member> newMembers) {
        return new LedgerData(newMembers, assetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withAssetTypes(List<AssetType> newAssetTypes) {
        return new LedgerData(members, newAssetTypes, expenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withExpenseTypes(List<ExpenseType> newExpenseTypes) {
        return new LedgerData(members, assetTypes, newExpenseTypes, incomes, expenses, openingBalances);
    }

    public LedgerData withIncomes(List<IncomeRecord> newIncomes) {
        return new LedgerData(members, assetTypes, expenseTypes, newIncomes, expenses, openingBalances);
    }

    public LedgerData withExpenses(List<ExpenseRecord> newExpenses) {
        return new LedgerData(members, assetTypes, expenseTypes, incomes, newExpenses, openingBalances);
    }

    public LedgerData withOpeningBalances(List<OpeningBalance> newOpeningBalances) {
        return new LedgerData(members, assetTypes, expenseTypes, incomes, expenses, newOpeningBalances);
    }
}
