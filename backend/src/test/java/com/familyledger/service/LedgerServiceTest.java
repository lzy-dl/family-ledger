package com.familyledger.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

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
import com.familyledger.storage.JsonLedgerStore;

/** 账本业务：成员、类型、收入、支出的正常路径 + 边界值 + 异常 + NULL。 */
class LedgerServiceTest {

    @TempDir
    Path tempDir;

    private JsonLedgerStore store;
    private LedgerService service;

    @BeforeEach
    void setUp() {
        store = new JsonLedgerStore(tempDir.toFile());
        service = new LedgerService(store);
    }

    private Member newMember(String name) {
        return service.addMember(new MemberRequest(name, "其他"));
    }

    private IncomeRecord newIncome(Member member, String assetTypeId, String amount, String date) {
        return service.addIncome(new IncomeRequest(member.id(), assetTypeId,
                new BigDecimal(amount), LocalDate.parse(date), null));
    }

    private ExpenseRecord newExpense(Member member, String expenseTypeId, String assetTypeId,
                                     String amount, String date) {
        return service.addExpense(new ExpenseRequest(member.id(), expenseTypeId, assetTypeId,
                new BigDecimal(amount), LocalDate.parse(date), null));
    }

    private Institution newInstitution(String name) {
        return service.addInstitution(new InstitutionRequest(name));
    }

    // ------------------------------------------------------------------ 初始化

    @Test
    @DisplayName("首次访问写入默认资产类型与支出类型，且全部为内置")
    void seedsDefaultTypesOnFirstUse() {
        assertThat(store.exists()).isFalse();

        assertThat(service.assetTypes()).extracting(AssetType::name)
                .containsExactly("定期", "活期", "理财产品");
        assertThat(service.assetTypes()).allMatch(AssetType::builtIn);
        assertThat(service.expenseTypes()).extracting(ExpenseType::name)
                .containsExactly("日常吃饭", "交通出行", "房贷", "车辆相关", "衣服", "生活支出");
        assertThat(service.expenseTypes()).allMatch(ExpenseType::builtIn);
        assertThat(store.exists()).isTrue();
    }

    // ------------------------------------------------------------------ 成员

    @Test
    @DisplayName("新增成员：名称去空格，角色必填")
    void addMemberHappyPath() {
        Member member = service.addMember(new MemberRequest("  成员A  ", " 本人 "));

        assertThat(member.id()).startsWith("m-");
        assertThat(member.name()).isEqualTo("成员A");
        assertThat(member.role()).isEqualTo("本人");
        assertThat(service.members()).containsExactly(member);
    }

    @Test
    @DisplayName("新增成员：null 请求、空名称、超长名称、空角色都被拒绝")
    void addMemberValidation() {
        assertThatThrownBy(() -> service.addMember(null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("请求内容不能为空");
        assertThatThrownBy(() -> service.addMember(new MemberRequest(null, "本人")))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("成员名称不能为空");
        assertThatThrownBy(() -> service.addMember(new MemberRequest("   ", "本人")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.addMember(new MemberRequest("a".repeat(21), "本人")))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("20");
        assertThatThrownBy(() -> service.addMember(new MemberRequest("成员A", null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("成员角色不能为空");
    }

    @Test
    @DisplayName("成员重名（忽略大小写）返回 409")
    void duplicateMemberName() {
        newMember("Tom");

        assertThatThrownBy(() -> newMember("tom"))
                .isInstanceOf(ConflictException.class).hasMessageContaining("已存在");
    }

    @Test
    @DisplayName("成员数量边界：第 50 人成功，第 51 人被拒绝")
    void memberLimitBoundary() {
        for (int i = 1; i <= 50; i++) {
            newMember("成员" + i);
        }
        assertThat(service.members()).hasSize(50);
        assertThatThrownBy(() -> newMember("成员51"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("上限");
    }

    @Test
    @DisplayName("修改成员：成功改名改角色；保持原名不报错；改成他人名字 409；不存在 404")
    void updateMemberRules() {
        Member zhang = newMember("成员A");
        Member li = newMember("成员B");

        Member updated = service.updateMember(li.id(), new MemberRequest("成员B", "配偶"));
        assertThat(updated.role()).isEqualTo("配偶");

        assertThat(service.updateMember(zhang.id(), new MemberRequest("成员A", "本人")).name()).isEqualTo("成员A");

        assertThatThrownBy(() -> service.updateMember(li.id(), new MemberRequest("成员A", "配偶")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.updateMember("m-missing", new MemberRequest("成员C", "本人")))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("不存在");
    }

    @Test
    @DisplayName("删除成员：级联删除其收入、支出、期初余额，不影响其他成员")
    void deleteMemberCascades() {
        Member zhang = newMember("成员A");
        Member li = newMember("成员B");
        newIncome(zhang, "at-fixed", "100.00", "2026-12-01");
        newIncome(li, "at-fixed", "200.00", "2026-12-01");
        newExpense(zhang, "et-food", "at-demand", "10.00", "2026-12-02");
        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-wealth", new BigDecimal("50.00")));

        service.deleteMember(zhang.id());

        assertThat(service.members()).extracting(Member::id).containsExactly(li.id());
        assertThat(service.incomes(null, null)).hasSize(1);
        assertThat(service.incomes(null, null).get(0).memberId()).isEqualTo(li.id());
        assertThat(service.expenses(null, null)).isEmpty();
        assertThat(service.openingBalances(null)).isEmpty();
        assertThatThrownBy(() -> service.incomes(zhang.id(), null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("“本人”全局唯一：第二人新增或编辑为“本人”均被拒绝")
    void onlyOneOwnerRole() {
        Member owner = newMember("成员A");
        service.updateMember(owner.id(), new MemberRequest("成员A", "本人"));

        assertThatThrownBy(() -> service.addMember(new MemberRequest("成员B", "本人")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("已有一位本人");

        Member other = newMember("成员C");
        assertThatThrownBy(() -> service.updateMember(other.id(), new MemberRequest("成员C", "本人")))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("已有一位本人");
    }

    @Test
    @DisplayName("原本人改掉角色或删除后，可重新指定“本人”")
    void ownerRoleFreed() {
        Member owner = newMember("成员A");
        service.updateMember(owner.id(), new MemberRequest("成员A", "本人"));
        Member other = newMember("成员B");

        service.updateMember(owner.id(), new MemberRequest("成员A", "配偶"));
        Member promoted = service.updateMember(other.id(), new MemberRequest("成员B", "本人"));
        assertThat(promoted.role()).isEqualTo("本人");

        service.deleteMember(promoted.id());
        Member third = newMember("成员C");
        assertThat(service.updateMember(third.id(), new MemberRequest("成员C", "本人")).role())
                .isEqualTo("本人");
    }

    @Test
    @DisplayName("删除不存在的成员返回 404")
    void deleteMissingMember() {
        assertThatThrownBy(() -> service.deleteMember("m-missing"))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 金融机构

    @Test
    @DisplayName("金融机构：新增去空格、重名 409、空白/NULL 400")
    void institutionValidation() {
        Institution bank = service.addInstitution(new InstitutionRequest("  招商银行  "));

        assertThat(bank.id()).startsWith("inst-");
        assertThat(bank.name()).isEqualTo("招商银行");
        assertThat(bank.order()).isEqualTo(1);
        assertThat(service.institutions()).containsExactly(bank);
        assertThatThrownBy(() -> service.addInstitution(new InstitutionRequest("招商银行")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.addInstitution(new InstitutionRequest("   ")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.addInstitution(null))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.deleteInstitution("inst-missing"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("金融机构：未使用可删除，被收入/期初引用时 409")
    void institutionDeleteRules() {
        Member member = newMember("成员A");
        Institution unused = newInstitution("待删除银行");
        service.deleteInstitution(unused.id());
        assertThat(service.institutions()).isEmpty();

        Institution bank = newInstitution("招商银行");
        service.addIncome(new IncomeRequest(member.id(), bank.id(), "at-fixed",
                new BigDecimal("100.00"), LocalDate.of(2026, 12, 1), null));
        assertThatThrownBy(() -> service.deleteInstitution(bank.id()))
                .isInstanceOf(ConflictException.class).hasMessageContaining("已有记录");

        Institution openingBank = newInstitution("期初银行");
        service.setOpeningBalance(new OpeningBalanceRequest(member.id(), openingBank.id(),
                "at-fixed", new BigDecimal("100.00")));
        assertThatThrownBy(() -> service.deleteInstitution(openingBank.id()))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    @DisplayName("收入、支出、期初余额都能关联金融机构；未知机构 404")
    void recordsLinkInstitution() {
        Member member = newMember("成员A");
        Institution bank = newInstitution("招商银行");

        IncomeRecord income = service.addIncome(new IncomeRequest(member.id(), bank.id(), "at-fixed",
                new BigDecimal("100.00"), LocalDate.of(2026, 12, 1), null));
        assertThat(income.institutionId()).isEqualTo(bank.id());

        ExpenseRecord expense = service.addExpense(new ExpenseRequest(member.id(), bank.id(),
                "et-food", "at-demand", new BigDecimal("20.00"), LocalDate.of(2026, 12, 2), null));
        assertThat(expense.institutionId()).isEqualTo(bank.id());

        service.setOpeningBalance(new OpeningBalanceRequest(member.id(), bank.id(),
                "at-fixed", new BigDecimal("500.00")));
        service.setOpeningBalance(new OpeningBalanceRequest(member.id(), bank.id(),
                "at-fixed", new BigDecimal("600.00")));
        assertThat(service.openingBalances(member.id())).hasSize(1);
        assertThat(service.openingBalances(member.id()).get(0).institutionId()).isEqualTo(bank.id());

        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(member.id(), "inst-missing",
                "at-fixed", new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("金融机构不存在");
    }

    @Test
    @DisplayName("金融机构数量边界：第 50 个成功，第 51 个失败")
    void institutionLimitBoundary() {
        for (int i = 1; i <= 50; i++) {
            newInstitution("机构" + i);
        }
        assertThat(service.institutions()).hasSize(50);
        assertThatThrownBy(() -> newInstitution("机构51"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("上限");
    }

    // ------------------------------------------------------------------ 资产类型

    @Test
    @DisplayName("新增资产类型：order 递增、builtIn=false、重名（忽略大小写）409")
    void addAssetTypeRules() {
        AssetType stock = service.addAssetType(new TypeRequest(" 股票 "));

        assertThat(stock.name()).isEqualTo("股票");
        assertThat(stock.builtIn()).isFalse();
        assertThat(stock.order()).isEqualTo(4);
        assertThatThrownBy(() -> service.addAssetType(new TypeRequest("股票")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.addAssetType(new TypeRequest("定期")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.addAssetType(null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("资产类型数量边界：第 50 个成功，第 51 个失败")
    void assetTypeLimitBoundary() {
        for (int i = 1; i <= 47; i++) {
            service.addAssetType(new TypeRequest("自定义" + i));
        }
        assertThat(service.assetTypes()).hasSize(50);
        assertThatThrownBy(() -> service.addAssetType(new TypeRequest("多余")))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("上限");
    }

    @Test
    @DisplayName("删除资产类型：内置 409、被收入/支出/期初引用 409、未使用成功、不存在 404")
    void deleteAssetTypeRules() {
        assertThatThrownBy(() -> service.deleteAssetType("at-fixed"))
                .isInstanceOf(ConflictException.class).hasMessageContaining("内置");

        AssetType stock = service.addAssetType(new TypeRequest("股票"));
        Member zhang = newMember("成员A");
        newIncome(zhang, stock.id(), "100.00", "2026-12-01");
        assertThatThrownBy(() -> service.deleteAssetType(stock.id()))
                .isInstanceOf(ConflictException.class).hasMessageContaining("已有记录");

        AssetType fund = service.addAssetType(new TypeRequest("基金"));
        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), fund.id(), new BigDecimal("1.00")));
        assertThatThrownBy(() -> service.deleteAssetType(fund.id()))
                .isInstanceOf(ConflictException.class);

        AssetType unused = service.addAssetType(new TypeRequest("黄金"));
        service.deleteAssetType(unused.id());
        assertThat(service.assetTypes()).extracting(AssetType::name).doesNotContain("黄金");

        assertThatThrownBy(() -> service.deleteAssetType("at-missing"))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 支出类型

    @Test
    @DisplayName("新增/删除支出类型：重名 409、内置 409、被引用 409、未使用成功")
    void expenseTypeRules() {
        ExpenseType travel = service.addExpenseType(new TypeRequest("旅行"));
        assertThat(travel.builtIn()).isFalse();

        assertThatThrownBy(() -> service.addExpenseType(new TypeRequest("旅行")))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> service.deleteExpenseType("et-food"))
                .isInstanceOf(ConflictException.class).hasMessageContaining("内置");

        Member zhang = newMember("成员A");
        newExpense(zhang, travel.id(), "at-demand", "10.00", "2026-12-01");
        assertThatThrownBy(() -> service.deleteExpenseType(travel.id()))
                .isInstanceOf(ConflictException.class).hasMessageContaining("已有记录");

        ExpenseType unused = service.addExpenseType(new TypeRequest("宠物"));
        service.deleteExpenseType(unused.id());
        assertThat(service.expenseTypes()).extracting(ExpenseType::name).doesNotContain("宠物");
        assertThatThrownBy(() -> service.deleteExpenseType("et-missing"))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 收入

    @Test
    @DisplayName("新增收入：字段完整、金额两位小数、备注 null 转空串")
    void addIncomeHappyPath() {
        Member zhang = newMember("成员A");

        IncomeRecord record = service.addIncome(new IncomeRequest(zhang.id(), "at-fixed",
                new BigDecimal("1234.5"), LocalDate.of(2026, 12, 1), "  年终奖  "));

        assertThat(record.id()).startsWith("in-");
        assertThat(record.amount()).isEqualByComparingTo("1234.50");
        assertThat(record.note()).isEqualTo("年终奖");
        assertThat(service.incomes(null, null)).containsExactly(record);
    }

    @Test
    @DisplayName("收入 NULL/空引用：请求、成员、资产类型、金额、日期为空都被拒绝")
    void addIncomeNullValues() {
        Member zhang = newMember("成员A");

        assertThatThrownBy(() -> service.addIncome(null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("请求内容不能为空");
        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(null, "at-fixed",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("家庭成员不能为空");
        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(zhang.id(), null,
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("资产类型不能为空");
        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(zhang.id(), "at-fixed",
                null, LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("收入金额不能为空");
        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(zhang.id(), "at-fixed",
                new BigDecimal("1.00"), null, null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("记录日期不能为空");
    }

    @Test
    @DisplayName("收入引用校验：成员或资产类型不存在返回 404")
    void addIncomeUnknownReferences() {
        Member zhang = newMember("成员A");

        assertThatThrownBy(() -> service.addIncome(new IncomeRequest("m-missing", "at-fixed",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("家庭成员不存在");
        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(zhang.id(), "at-missing",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("资产类型不存在");
    }

    @Test
    @DisplayName("收入金额边界：0 允许；负数、三位小数、超上限被拒绝；上限值本身通过")
    void addIncomeAmountBoundaries() {
        Member zhang = newMember("成员A");

        IncomeRecord zero = newIncome(zhang, "at-fixed", "0", "2026-12-01");
        assertThat(zero.amount()).isEqualByComparingTo("0.00");
        assertThatThrownBy(() -> newIncome(zhang, "at-fixed", "-0.01", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为负数");
        assertThatThrownBy(() -> newIncome(zhang, "at-fixed", "1.234", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("两位小数");
        assertThatThrownBy(() -> newIncome(zhang, "at-fixed", "1000000000000.00", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("超出上限");

        IncomeRecord max = newIncome(zhang, "at-fixed", "999999999999.99", "2026-12-01");
        assertThat(max.amount()).isEqualByComparingTo("999999999999.99");
    }

    @Test
    @DisplayName("收入日期边界：1969-12-31 与 2101-01-01 被拒绝；1970-01-01、2100-12-31 通过")
    void addIncomeDateBoundaries() {
        Member zhang = newMember("成员A");

        assertThatThrownBy(() -> newIncome(zhang, "at-fixed", "1.00", "1969-12-31"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("1970-01-01");
        assertThatThrownBy(() -> newIncome(zhang, "at-fixed", "1.00", "2101-01-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("2100-12-31");

        assertThat(newIncome(zhang, "at-fixed", "1.00", "1970-01-01").date())
                .isEqualTo(LocalDate.of(1970, 1, 1));
        assertThat(newIncome(zhang, "at-fixed", "1.00", "2100-12-31").date())
                .isEqualTo(LocalDate.of(2100, 12, 31));
    }

    @Test
    @DisplayName("收入备注长度边界：100 字通过，101 字被拒绝")
    void incomeNoteBoundary() {
        Member zhang = newMember("成员A");

        IncomeRecord ok = service.addIncome(new IncomeRequest(zhang.id(), "at-fixed",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), "a".repeat(100)));
        assertThat(ok.note()).hasSize(100);

        assertThatThrownBy(() -> service.addIncome(new IncomeRequest(zhang.id(), "at-fixed",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), "a".repeat(101))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("备注");
    }

    @Test
    @DisplayName("收入列表：按日期倒序，支持成员与月份过滤；非法月份 400，未知成员 404")
    void listIncomesFiltersAndSorts() {
        Member zhang = newMember("成员A");
        Member li = newMember("成员B");
        newIncome(zhang, "at-fixed", "10.00", "2026-12-01");
        newIncome(zhang, "at-fixed", "20.00", "2026-12-03");
        newIncome(li, "at-fixed", "30.00", "2026-11-30");

        assertThat(service.incomes(null, null)).extracting(IncomeRecord::date)
                .containsExactly(LocalDate.of(2026, 12, 3), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 11, 30));
        assertThat(service.incomes(zhang.id(), null)).hasSize(2);
        assertThat(service.incomes(null, "2026-12")).hasSize(2);
        assertThat(service.incomes(null, "2026-11")).hasSize(1);
        assertThat(service.incomes(null, "2027-01")).isEmpty();

        assertThatThrownBy(() -> service.incomes(null, "2026-13"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("YYYY-MM");
        assertThatThrownBy(() -> service.incomes("m-missing", null))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("脏数据中的不完整收入记录被忽略，不影响查询")
    void incompleteIncomeRecordsIgnored() {
        store.save(new LedgerData(
                List.of(new Member("m-1", "成员A", "本人")),
                List.of(new AssetType("at-fixed", "定期", true, 1)),
                List.of(),
                List.of(new IncomeRecord("in-bad", "m-1", "at-fixed", null, null, null)),
                List.of(),
                List.of()));

        assertThat(service.incomes(null, null)).isEmpty();
    }

    @Test
    @DisplayName("修改收入：金额与类型生效、id 不变；记录不存在 404")
    void updateIncomeRules() {
        Member zhang = newMember("成员A");
        IncomeRecord record = newIncome(zhang, "at-fixed", "100.00", "2026-12-01");

        IncomeRecord updated = service.updateIncome(record.id(), new IncomeRequest(zhang.id(), "at-demand",
                new BigDecimal("250.00"), LocalDate.of(2026, 12, 5), "调整"));

        assertThat(updated.id()).isEqualTo(record.id());
        assertThat(updated.amount()).isEqualByComparingTo("250.00");
        assertThat(updated.assetTypeId()).isEqualTo("at-demand");
        assertThat(updated.date()).isEqualTo(LocalDate.of(2026, 12, 5));
        assertThat(service.incomes(null, null)).containsExactly(updated);

        assertThatThrownBy(() -> service.updateIncome("in-missing", new IncomeRequest(zhang.id(), "at-fixed",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("删除收入：成功移除；重复删除 404")
    void deleteIncomeRules() {
        Member zhang = newMember("成员A");
        IncomeRecord record = newIncome(zhang, "at-fixed", "100.00", "2026-12-01");

        service.deleteIncome(record.id());
        assertThat(service.incomes(null, null)).isEmpty();

        assertThatThrownBy(() -> service.deleteIncome(record.id()))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 支出

    @Test
    @DisplayName("新增支出：同时记录支出类型与扣减资产类型")
    void addExpenseHappyPath() {
        Member zhang = newMember("成员A");

        ExpenseRecord record = newExpense(zhang, "et-food", "at-demand", "35.50", "2026-12-02");

        assertThat(record.id()).startsWith("ex-");
        assertThat(record.expenseTypeId()).isEqualTo("et-food");
        assertThat(record.assetTypeId()).isEqualTo("at-demand");
        assertThat(record.amount()).isEqualByComparingTo("35.50");
        assertThat(service.expenses(null, null)).containsExactly(record);
    }

    @Test
    @DisplayName("支出 NULL/引用校验：请求、成员、支出类型、扣减资产、金额、日期")
    void addExpenseNullAndReferenceRules() {
        Member zhang = newMember("成员A");

        assertThatThrownBy(() -> service.addExpense(null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("请求内容不能为空");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(null, "et-food", "at-demand",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("家庭成员不能为空");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), null, "at-demand",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("支出类型不能为空");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), "et-food", null,
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("扣减资产类型不能为空");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), "et-food", "at-demand",
                null, LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("支出金额不能为空");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), "et-food", "at-demand",
                new BigDecimal("1.00"), null, null)))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("记录日期不能为空");

        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), "et-missing", "at-demand",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("支出类型不存在");
        assertThatThrownBy(() -> service.addExpense(new ExpenseRequest(zhang.id(), "et-food", "at-missing",
                new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class).hasMessageContaining("资产类型不存在");
    }

    @Test
    @DisplayName("支出金额边界：0 允许；负数、三位小数、超上限被拒绝")
    void addExpenseAmountBoundaries() {
        Member zhang = newMember("成员A");

        ExpenseRecord zero = newExpense(zhang, "et-food", "at-demand", "0", "2026-12-01");
        assertThat(zero.amount()).isEqualByComparingTo("0.00");
        assertThatThrownBy(() -> newExpense(zhang, "et-food", "at-demand", "-1.00", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为负数");
        assertThatThrownBy(() -> newExpense(zhang, "et-food", "at-demand", "1.234", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("两位小数");
        assertThatThrownBy(() -> newExpense(zhang, "et-food", "at-demand", "1000000000000.00", "2026-12-01"))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("超出上限");
    }

    @Test
    @DisplayName("支出列表：按日期倒序、成员与月份过滤")
    void listExpensesFilters() {
        Member zhang = newMember("成员A");
        Member li = newMember("成员B");
        newExpense(zhang, "et-food", "at-demand", "10.00", "2026-12-01");
        newExpense(li, "et-food", "at-demand", "20.00", "2026-11-15");

        assertThat(service.expenses(null, null)).hasSize(2);
        assertThat(service.expenses(zhang.id(), null)).hasSize(1);
        assertThat(service.expenses(null, "2025-01")).isEmpty();
        assertThat(service.expenses(null, "2026-12")).hasSize(1);
    }

    @Test
    @DisplayName("修改 / 删除支出：id 与关联字段正确；不存在 404")
    void updateAndDeleteExpense() {
        Member zhang = newMember("成员A");
        ExpenseRecord record = newExpense(zhang, "et-food", "at-demand", "10.00", "2026-12-01");

        ExpenseRecord updated = service.updateExpense(record.id(), new ExpenseRequest(zhang.id(),
                "et-transport", "at-fixed", new BigDecimal("20.00"), LocalDate.of(2026, 12, 2), "打车"));
        assertThat(updated.id()).isEqualTo(record.id());
        assertThat(updated.expenseTypeId()).isEqualTo("et-transport");
        assertThat(updated.assetTypeId()).isEqualTo("at-fixed");
        assertThat(updated.note()).isEqualTo("打车");

        service.deleteExpense(updated.id());
        assertThat(service.expenses(null, null)).isEmpty();

        assertThatThrownBy(() -> service.deleteExpense(updated.id()))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.updateExpense("ex-missing", new ExpenseRequest(zhang.id(),
                "et-food", "at-demand", new BigDecimal("1.00"), LocalDate.of(2026, 12, 1), null)))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 期初余额

    @Test
    @DisplayName("期初余额：同一成员+资产类型覆盖写入，0 允许，负数拒绝")
    void openingBalanceRules() {
        Member zhang = newMember("成员A");

        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-fixed", new BigDecimal("100.00")));
        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-fixed", new BigDecimal("200.00")));

        assertThat(service.openingBalances(zhang.id())).hasSize(1);
        assertThat(service.openingBalances(zhang.id()).get(0).amount()).isEqualByComparingTo("200.00");

        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-demand", BigDecimal.ZERO));
        assertThat(service.openingBalances(zhang.id())).hasSize(2);

        assertThatThrownBy(() -> service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-wealth",
                new BigDecimal("-1.00"))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("不能为负数");
        assertThatThrownBy(() -> service.setOpeningBalance(null))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("请求内容不能为空");
        assertThatThrownBy(() -> service.setOpeningBalance(new OpeningBalanceRequest(null, "at-fixed",
                new BigDecimal("1.00"))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("家庭成员不能为空");
        assertThatThrownBy(() -> service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), null,
                new BigDecimal("1.00"))))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("资产类型不能为空");
        assertThatThrownBy(() -> service.setOpeningBalance(new OpeningBalanceRequest("m-missing", "at-fixed",
                new BigDecimal("1.00"))))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-missing",
                new BigDecimal("1.00"))))
                .isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.openingBalances("m-missing"))
                .isInstanceOf(NotFoundException.class);
    }

    // ------------------------------------------------------------------ 持久化

    @Test
    @DisplayName("重启模拟：新建服务从同一目录读回全部数据")
    void dataSurvivesRestart() {
        Member zhang = newMember("成员A");
        newIncome(zhang, "at-fixed", "888.88", "2026-12-01");
        service.setOpeningBalance(new OpeningBalanceRequest(zhang.id(), "at-fixed", new BigDecimal("1000.00")));

        LedgerService reloaded = new LedgerService(new JsonLedgerStore(tempDir.toFile()));

        assertThat(reloaded.members()).hasSize(1);
        assertThat(reloaded.incomes(null, null)).hasSize(1);
        assertThat(reloaded.openingBalances(null)).hasSize(1);
        assertThat(reloaded.incomes(null, null).get(0).amount()).isEqualByComparingTo("888.88");
    }
}
