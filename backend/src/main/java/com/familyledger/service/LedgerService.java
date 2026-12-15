package com.familyledger.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.familyledger.dto.ExpenseRequest;
import com.familyledger.dto.IncomeRequest;
import com.familyledger.dto.InstitutionRequest;
import com.familyledger.dto.MemberRequest;
import com.familyledger.dto.OpeningBalanceRequest;
import com.familyledger.dto.TypeRequest;
import com.familyledger.error.BadRequestException;
import com.familyledger.error.ConflictException;
import com.familyledger.error.NotFoundException;
import com.familyledger.model.AssetType;
import com.familyledger.model.ExpenseRecord;
import com.familyledger.model.ExpenseType;
import com.familyledger.model.IncomeRecord;
import com.familyledger.model.Institution;
import com.familyledger.model.LedgerData;
import com.familyledger.model.Member;
import com.familyledger.model.OpeningBalance;
import com.familyledger.storage.JsonLedgerStore;

/**
 * 账本业务：成员、类型、收入、支出、期初余额的增删改查。
 * 所有写操作都在同一把锁内完成「读文件 → 修改 → 写文件」，避免同进程并发写坏数据。
 */
@Service
public class LedgerService {

    private static final int MAX_TYPES = 50;
    private static final int MAX_MEMBERS = 50;

    private static final List<String> DEFAULT_ASSET_IDS = List.of("at-fixed", "at-demand", "at-wealth");
    private static final List<String> DEFAULT_ASSET_NAMES = List.of("定期", "活期", "理财产品");
    private static final List<String> DEFAULT_EXPENSE_IDS =
            List.of("et-food", "et-transport", "et-mortgage", "et-car", "et-clothes", "et-life");
    private static final List<String> DEFAULT_EXPENSE_NAMES =
            List.of("日常吃饭", "交通出行", "房贷", "车辆相关", "衣服", "生活支出");

    private final JsonLedgerStore store;
    private final Object lock = new Object();

    public LedgerService(JsonLedgerStore store) {
        this.store = Objects.requireNonNull(store, "store");
    }

    // ------------------------------------------------------------------ 查询

    public List<Member> members() {
        synchronized (lock) {
            return current().members();
        }
    }

    public List<AssetType> assetTypes() {
        synchronized (lock) {
            return sortedAssetTypes(current());
        }
    }

    public List<Institution> institutions() {
        synchronized (lock) {
            return sortedInstitutions(current());
        }
    }

    public List<ExpenseType> expenseTypes() {
        synchronized (lock) {
            return sortedExpenseTypes(current());
        }
    }

    public List<IncomeRecord> incomes(String memberId, String month) {
        synchronized (lock) {
            LedgerData data = current();
            String memberFilter = normalizeFilter(memberId);
            if (memberFilter != null) {
                requireMember(data, memberFilter);
            }
            YearMonth monthFilter = Validators.month(month);
            return data.incomes().stream()
                    .filter(LedgerService::isCompleteIncome)
                    .filter(r -> memberFilter == null || memberFilter.equals(r.memberId()))
                    .filter(r -> monthFilter == null || YearMonth.from(r.date()).equals(monthFilter))
                    .sorted(Comparator.comparing(IncomeRecord::date).reversed().thenComparing(IncomeRecord::id))
                    .toList();
        }
    }

    public List<ExpenseRecord> expenses(String memberId, String month) {
        synchronized (lock) {
            LedgerData data = current();
            String memberFilter = normalizeFilter(memberId);
            if (memberFilter != null) {
                requireMember(data, memberFilter);
            }
            YearMonth monthFilter = Validators.month(month);
            return data.expenses().stream()
                    .filter(LedgerService::isCompleteExpense)
                    .filter(r -> memberFilter == null || memberFilter.equals(r.memberId()))
                    .filter(r -> monthFilter == null || YearMonth.from(r.date()).equals(monthFilter))
                    .sorted(Comparator.comparing(ExpenseRecord::date).reversed().thenComparing(ExpenseRecord::id))
                    .toList();
        }
    }

    /** 当前完整账本快照，供统计服务使用。 */
    public LedgerData snapshot() {
        synchronized (lock) {
            return current();
        }
    }

    public List<OpeningBalance> openingBalances(String memberId) {
        synchronized (lock) {
            LedgerData data = current();
            String memberFilter = normalizeFilter(memberId);
            if (memberFilter != null) {
                requireMember(data, memberFilter);
            }
            return data.openingBalances().stream()
                    .filter(b -> b.memberId() != null && b.assetTypeId() != null && b.amount() != null)
                    .filter(b -> memberFilter == null || memberFilter.equals(b.memberId()))
                    .toList();
        }
    }

    // ------------------------------------------------------------------ 成员

    public Member addMember(MemberRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            if (data.members().size() >= MAX_MEMBERS) {
                throw new BadRequestException("家庭成员数量已达上限 " + MAX_MEMBERS + " 人");
            }
            String name = Validators.text(request == null ? null : request.name(), "成员名称");
            String role = Validators.text(request == null ? null : request.role(), "成员角色");
            ensureUniqueMemberName(data, name, null);
            ensureSingleOwner(data, role, null);
            Member member = new Member(newId("m"), name, role);
            commit(data.withMembers(append(data.members(), member)));
            return member;
        }
    }

    public Member updateMember(String id, MemberRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            Member existing = findMember(data, id);
            String name = Validators.text(request == null ? null : request.name(), "成员名称");
            String role = Validators.text(request == null ? null : request.role(), "成员角色");
            ensureUniqueMemberName(data, name, id);
            ensureSingleOwner(data, role, id);
            Member updated = new Member(existing.id(), name, role);
            List<Member> members = data.members().stream()
                    .map(m -> Objects.equals(m.id(), id) ? updated : m)
                    .toList();
            commit(data.withMembers(members));
            return updated;
        }
    }

    /** 删除成员，并级联删除其收入、支出与期初余额。 */
    public void deleteMember(String id) {
        synchronized (lock) {
            LedgerData data = current();
            findMember(data, id);
            commit(new LedgerData(
                    data.members().stream().filter(m -> !Objects.equals(m.id(), id)).toList(),
                    data.assetTypes(),
                    data.expenseTypes(),
                    data.incomes().stream().filter(r -> !Objects.equals(r.memberId(), id)).toList(),
                    data.expenses().stream().filter(r -> !Objects.equals(r.memberId(), id)).toList(),
                    data.openingBalances().stream().filter(b -> !Objects.equals(b.memberId(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 金融机构

    public Institution addInstitution(InstitutionRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            String name = Validators.text(request.name(), "金融机构名称");
            if (data.institutions().size() >= MAX_TYPES) {
                throw new BadRequestException("金融机构数量已达上限 " + MAX_TYPES + " 个");
            }
            ensureUniqueTypeName(data.institutions().stream().map(Institution::name).toList(), name);
            int order = data.institutions().stream().mapToInt(Institution::order).max().orElse(0) + 1;
            Institution institution = new Institution(newId("inst"), name, order);
            commit(data.withInstitutions(append(data.institutions(), institution)));
            return institution;
        }
    }

    public void deleteInstitution(String id) {
        synchronized (lock) {
            LedgerData data = current();
            Institution institution = findInstitution(data, id);
            boolean inUse = data.incomes().stream().anyMatch(r -> Objects.equals(r.institutionId(), id))
                    || data.expenses().stream().anyMatch(r -> Objects.equals(r.institutionId(), id))
                    || data.openingBalances().stream().anyMatch(b -> Objects.equals(b.institutionId(), id));
            if (inUse) {
                throw new ConflictException("该金融机构已有记录，不能删除：" + institution.name());
            }
            commit(data.withInstitutions(
                    data.institutions().stream().filter(t -> !Objects.equals(t.id(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 资产类型

    public AssetType addAssetType(TypeRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            String name = Validators.text(request == null ? null : request.name(), "资产类型名称");
            if (data.assetTypes().size() >= MAX_TYPES) {
                throw new BadRequestException("资产类型数量已达上限 " + MAX_TYPES + " 个");
            }
            ensureUniqueTypeName(data.assetTypes().stream().map(AssetType::name).toList(), name);
            int order = data.assetTypes().stream().mapToInt(AssetType::order).max().orElse(0) + 1;
            AssetType type = new AssetType(newId("at"), name, false, order);
            commit(data.withAssetTypes(append(data.assetTypes(), type)));
            return type;
        }
    }

    public void deleteAssetType(String id) {
        synchronized (lock) {
            LedgerData data = current();
            AssetType type = findAssetType(data, id);
            if (type.builtIn()) {
                throw new ConflictException("内置资产类型不能删除：" + type.name());
            }
            boolean inUse = data.incomes().stream().anyMatch(r -> Objects.equals(r.assetTypeId(), id))
                    || data.expenses().stream().anyMatch(r -> Objects.equals(r.assetTypeId(), id))
                    || data.openingBalances().stream().anyMatch(b -> Objects.equals(b.assetTypeId(), id));
            if (inUse) {
                throw new ConflictException("该资产类型已有记录，不能删除：" + type.name());
            }
            commit(data.withAssetTypes(
                    data.assetTypes().stream().filter(t -> !Objects.equals(t.id(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 支出类型

    public ExpenseType addExpenseType(TypeRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            String name = Validators.text(request == null ? null : request.name(), "支出类型名称");
            if (data.expenseTypes().size() >= MAX_TYPES) {
                throw new BadRequestException("支出类型数量已达上限 " + MAX_TYPES + " 个");
            }
            ensureUniqueTypeName(data.expenseTypes().stream().map(ExpenseType::name).toList(), name);
            int order = data.expenseTypes().stream().mapToInt(ExpenseType::order).max().orElse(0) + 1;
            ExpenseType type = new ExpenseType(newId("et"), name, false, order);
            commit(data.withExpenseTypes(append(data.expenseTypes(), type)));
            return type;
        }
    }

    public void deleteExpenseType(String id) {
        synchronized (lock) {
            LedgerData data = current();
            ExpenseType type = findExpenseType(data, id);
            if (type.builtIn()) {
                throw new ConflictException("内置支出类型不能删除：" + type.name());
            }
            boolean inUse = data.expenses().stream().anyMatch(r -> Objects.equals(r.expenseTypeId(), id));
            if (inUse) {
                throw new ConflictException("该支出类型已有记录，不能删除：" + type.name());
            }
            commit(data.withExpenseTypes(
                    data.expenseTypes().stream().filter(t -> !Objects.equals(t.id(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 收入

    public IncomeRecord addIncome(IncomeRequest request) {
        synchronized (lock) {
            LedgerData data = current();
            IncomeRecord record = buildIncome(data, request, newId("in"));
            commit(data.withIncomes(append(data.incomes(), record)));
            return record;
        }
    }

    public IncomeRecord updateIncome(String id, IncomeRequest request) {
        synchronized (lock) {
            LedgerData data = current();
            IncomeRecord existing = findIncome(data, id);
            IncomeRecord updated = buildIncome(data, request, existing.id());
            List<IncomeRecord> incomes = data.incomes().stream()
                    .map(r -> Objects.equals(r.id(), id) ? updated : r)
                    .toList();
            commit(data.withIncomes(incomes));
            return updated;
        }
    }

    public void deleteIncome(String id) {
        synchronized (lock) {
            LedgerData data = current();
            findIncome(data, id);
            commit(data.withIncomes(
                    data.incomes().stream().filter(r -> !Objects.equals(r.id(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 支出

    public ExpenseRecord addExpense(ExpenseRequest request) {
        synchronized (lock) {
            LedgerData data = current();
            ExpenseRecord record = buildExpense(data, request, newId("ex"));
            commit(data.withExpenses(append(data.expenses(), record)));
            return record;
        }
    }

    public ExpenseRecord updateExpense(String id, ExpenseRequest request) {
        synchronized (lock) {
            LedgerData data = current();
            ExpenseRecord existing = findExpense(data, id);
            ExpenseRecord updated = buildExpense(data, request, existing.id());
            List<ExpenseRecord> expenses = data.expenses().stream()
                    .map(r -> Objects.equals(r.id(), id) ? updated : r)
                    .toList();
            commit(data.withExpenses(expenses));
            return updated;
        }
    }

    public void deleteExpense(String id) {
        synchronized (lock) {
            LedgerData data = current();
            findExpense(data, id);
            commit(data.withExpenses(
                    data.expenses().stream().filter(r -> !Objects.equals(r.id(), id)).toList()));
        }
    }

    // ------------------------------------------------------------------ 期初余额

    /** 同一成员 + 同一金融机构 + 同一资产类型只保留一条期初余额，重复设置会覆盖。 */
    public OpeningBalance setOpeningBalance(OpeningBalanceRequest request) {
        synchronized (lock) {
            if (request == null) {
                throw new BadRequestException("请求内容不能为空");
            }
            LedgerData data = current();
            String memberId = Validators.reference(request.memberId(), "家庭成员");
            requireMember(data, memberId);
            String institutionId = Validators.optionalReference(request.institutionId());
            if (institutionId != null) {
                requireInstitution(data, institutionId);
            }
            String assetTypeId = Validators.reference(request.assetTypeId(), "资产类型");
            requireAssetType(data, assetTypeId);
            BigDecimal amount = Validators.amount(request.amount(), "期初余额", false);

            List<OpeningBalance> balances = new ArrayList<>(data.openingBalances());
            balances.removeIf(b -> memberId.equals(b.memberId())
                    && Objects.equals(institutionId, b.institutionId())
                    && assetTypeId.equals(b.assetTypeId()));
            OpeningBalance balance = new OpeningBalance(memberId, institutionId, assetTypeId, amount);
            balances.add(balance);
            commit(data.withOpeningBalances(List.copyOf(balances)));
            return balance;
        }
    }

    // ------------------------------------------------------------------ 内部实现

    private LedgerData current() {
        if (!store.exists()) {
            LedgerData seeded = seed();
            store.save(seeded);
            return seeded;
        }
        return store.load();
    }

    private void commit(LedgerData data) {
        store.save(data);
    }

    private static LedgerData seed() {
        List<AssetType> assets = new ArrayList<>();
        for (int i = 0; i < DEFAULT_ASSET_NAMES.size(); i++) {
            assets.add(new AssetType(DEFAULT_ASSET_IDS.get(i), DEFAULT_ASSET_NAMES.get(i), true, i + 1));
        }
        List<ExpenseType> expenses = new ArrayList<>();
        for (int i = 0; i < DEFAULT_EXPENSE_NAMES.size(); i++) {
            expenses.add(new ExpenseType(DEFAULT_EXPENSE_IDS.get(i), DEFAULT_EXPENSE_NAMES.get(i), true, i + 1));
        }
        return new LedgerData(List.of(), assets, expenses, List.of(), List.of(), List.of());
    }

    private IncomeRecord buildIncome(LedgerData data, IncomeRequest request, String id) {
        if (request == null) {
            throw new BadRequestException("请求内容不能为空");
        }
        String memberId = Validators.reference(request.memberId(), "家庭成员");
        requireMember(data, memberId);
        String institutionId = Validators.optionalReference(request.institutionId());
        if (institutionId != null) {
            requireInstitution(data, institutionId);
        }
        String assetTypeId = Validators.reference(request.assetTypeId(), "资产类型");
        requireAssetType(data, assetTypeId);
        BigDecimal amount = Validators.amount(request.amount(), "收入金额", false);
        LocalDate date = Validators.date(request.date(), "记录日期");
        String note = Validators.note(request.note());
        return new IncomeRecord(id, memberId, institutionId, assetTypeId, amount, date, note);
    }

    private ExpenseRecord buildExpense(LedgerData data, ExpenseRequest request, String id) {
        if (request == null) {
            throw new BadRequestException("请求内容不能为空");
        }
        String memberId = Validators.reference(request.memberId(), "家庭成员");
        requireMember(data, memberId);
        String institutionId = Validators.optionalReference(request.institutionId());
        if (institutionId != null) {
            requireInstitution(data, institutionId);
        }
        String expenseTypeId = Validators.reference(request.expenseTypeId(), "支出类型");
        requireExpenseType(data, expenseTypeId);
        String assetTypeId = Validators.reference(request.assetTypeId(), "扣减资产类型");
        requireAssetType(data, assetTypeId);
        BigDecimal amount = Validators.amount(request.amount(), "支出金额", false);
        LocalDate date = Validators.date(request.date(), "记录日期");
        String note = Validators.note(request.note());
        return new ExpenseRecord(id, memberId, institutionId, expenseTypeId, assetTypeId, amount, date, note);
    }

    private static String normalizeFilter(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static boolean isCompleteIncome(IncomeRecord record) {
        return record.id() != null
                && record.memberId() != null
                && record.assetTypeId() != null
                && record.amount() != null
                && record.date() != null;
    }

    private static boolean isCompleteExpense(ExpenseRecord record) {
        return record.id() != null
                && record.memberId() != null
                && record.expenseTypeId() != null
                && record.assetTypeId() != null
                && record.amount() != null
                && record.date() != null;
    }

    private static Member findMember(LedgerData data, String id) {
        return data.members().stream()
                .filter(m -> Objects.equals(m.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("家庭成员不存在：" + id));
    }

    private static void requireMember(LedgerData data, String id) {
        findMember(data, id);
    }

    private static AssetType findAssetType(LedgerData data, String id) {
        return data.assetTypes().stream()
                .filter(t -> Objects.equals(t.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("资产类型不存在：" + id));
    }

    private static void requireAssetType(LedgerData data, String id) {
        findAssetType(data, id);
    }

    private static Institution findInstitution(LedgerData data, String id) {
        return data.institutions().stream()
                .filter(t -> Objects.equals(t.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("金融机构不存在：" + id));
    }

    private static void requireInstitution(LedgerData data, String id) {
        findInstitution(data, id);
    }

    private static ExpenseType findExpenseType(LedgerData data, String id) {
        return data.expenseTypes().stream()
                .filter(t -> Objects.equals(t.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("支出类型不存在：" + id));
    }

    private static void requireExpenseType(LedgerData data, String id) {
        findExpenseType(data, id);
    }

    private static IncomeRecord findIncome(LedgerData data, String id) {
        return data.incomes().stream()
                .filter(r -> Objects.equals(r.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("收入记录不存在：" + id));
    }

    private static ExpenseRecord findExpense(LedgerData data, String id) {
        return data.expenses().stream()
                .filter(r -> Objects.equals(r.id(), id))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("支出记录不存在：" + id));
    }

    private static void ensureUniqueMemberName(LedgerData data, String name, String excludeId) {
        boolean exists = data.members().stream()
                .filter(m -> m.name() != null)
                .anyMatch(m -> !Objects.equals(m.id(), excludeId) && m.name().equalsIgnoreCase(name));
        if (exists) {
            throw new ConflictException("家庭成员名称已存在：" + name);
        }
    }

    /** 角色“本人”全局只能有一位；excludeId 用于编辑时排除自己。 */
    private static void ensureSingleOwner(LedgerData data, String role, String excludeId) {
        String normalized = role == null ? "" : role.trim();
        if (!"本人".equals(normalized)) {
            return;
        }
        boolean exists = data.members().stream()
                .filter(m -> m.role() != null)
                .anyMatch(m -> !Objects.equals(m.id(), excludeId) && "本人".equals(m.role().trim()));
        if (exists) {
            throw new BadRequestException("已有一位本人，请先修改或删除原本人");
        }
    }

    private static void ensureUniqueTypeName(List<String> names, String name) {
        if (names.stream().filter(Objects::nonNull).anyMatch(n -> n.equalsIgnoreCase(name))) {
            throw new ConflictException("类型名称已存在：" + name);
        }
    }

    private static List<AssetType> sortedAssetTypes(LedgerData data) {
        return data.assetTypes().stream()
                .sorted(Comparator.comparingInt(AssetType::order)
                        .thenComparing(t -> t.name() == null ? "" : t.name()))
                .toList();
    }

    private static List<Institution> sortedInstitutions(LedgerData data) {
        return data.institutions().stream()
                .sorted(Comparator.comparingInt(Institution::order)
                        .thenComparing(t -> t.name() == null ? "" : t.name()))
                .toList();
    }

    private static List<ExpenseType> sortedExpenseTypes(LedgerData data) {
        return data.expenseTypes().stream()
                .sorted(Comparator.comparingInt(ExpenseType::order)
                        .thenComparing(t -> t.name() == null ? "" : t.name()))
                .toList();
    }

    private static <T> List<T> append(List<T> list, T item) {
        List<T> copy = new ArrayList<>(list);
        copy.add(item);
        return List.copyOf(copy);
    }

    private static String newId(String prefix) {
        return prefix + "-" + UUID.randomUUID();
    }
}
