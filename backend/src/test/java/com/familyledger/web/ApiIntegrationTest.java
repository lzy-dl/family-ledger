package com.familyledger.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.familyledger.dto.ExpenseRequest;
import com.familyledger.dto.HomeSummary;
import com.familyledger.dto.IncomeRequest;
import com.familyledger.dto.MemberRequest;
import com.familyledger.dto.OpeningBalanceRequest;
import com.familyledger.model.ExpenseRecord;
import com.familyledger.model.IncomeRecord;
import com.familyledger.model.LedgerData;
import com.familyledger.model.Member;
import com.familyledger.model.OpeningBalance;
import com.familyledger.storage.JsonLedgerStore;

/** 跨模块互通：REST 层验证收入/支出/期初余额对主页资产、收支对比、柱状图的实时影响。 */
@SpringBootTest
@AutoConfigureMockMvc
class ApiIntegrationTest {

    private static final Path DATA_DIR = createDataDir();

    private static Path createDataDir() {
        try {
            return Files.createTempDirectory("family-ledger-it-");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void dataDirectory(DynamicPropertyRegistry registry) {
        registry.add("ledger.data-dir", DATA_DIR::toString);
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private JsonLedgerStore store;

    @BeforeEach
    void resetData() throws IOException {
        Files.deleteIfExists(store.getDataFile().toPath());
        Files.deleteIfExists(store.getBackupFile().toPath());
    }

    @AfterAll
    static void cleanup() throws IOException {
        try (Stream<Path> paths = Files.walk(DATA_DIR)) {
            paths.sorted(Comparator.reverseOrder()).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                    // 清理失败不影响测试结果
                }
            });
        }
    }

    // ------------------------------------------------------------------ 辅助方法

    private Member createMember(String name) throws Exception {
        MvcResult result = mvc.perform(post("/api/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new MemberRequest(name, "本人"))))
                .andExpect(status().isCreated())
                .andReturn();
        return mapper.readValue(result.getResponse().getContentAsString(StandardCharsets.UTF_8), Member.class);
    }

    private IncomeRecord createIncome(String memberId, String assetTypeId, String amount, LocalDate date) throws Exception {
        MvcResult result = mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new IncomeRequest(
                                memberId, assetTypeId, new BigDecimal(amount), date, null))))
                .andExpect(status().isCreated())
                .andReturn();
        return mapper.readValue(result.getResponse().getContentAsString(StandardCharsets.UTF_8), IncomeRecord.class);
    }

    private ExpenseRecord createExpense(String memberId, String expenseTypeId, String assetTypeId,
                                        String amount, LocalDate date) throws Exception {
        MvcResult result = mvc.perform(post("/api/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new ExpenseRequest(
                                memberId, expenseTypeId, assetTypeId, new BigDecimal(amount), date, null))))
                .andExpect(status().isCreated())
                .andReturn();
        return mapper.readValue(result.getResponse().getContentAsString(StandardCharsets.UTF_8), ExpenseRecord.class);
    }

    private HomeSummary summary() throws Exception {
        MvcResult result = mvc.perform(get("/api/home/summary"))
                .andExpect(status().isOk())
                .andReturn();
        return mapper.readValue(result.getResponse().getContentAsString(StandardCharsets.UTF_8), HomeSummary.class);
    }

    // ------------------------------------------------------------------ 测试

    @Test
    @DisplayName("首次启动：自动写入 3 个资产类型、6 个支出类型，主页为 0")
    void seedsDefaultsAndEmptySummary() throws Exception {
        HomeSummary summary = summary();

        assertThat(summary.month()).isEqualTo(YearMonth.now().toString());
        assertThat(summary.totalAssets()).isEqualByComparingTo("0.00");
        assertThat(summary.assetCards()).hasSize(3);
        assertThat(summary.memberCount()).isZero();
        assertThat(summary.expenseByType()).isEmpty();

        mvc.perform(get("/api/asset-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));
        mvc.perform(get("/api/expense-types"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6));
    }

    @Test
    @DisplayName("互通主链路：收入→资产/收支对比；支出→扣减资产/柱状图；改删→实时重算；期初→只进资产")
    void fullCrossModuleFlow() throws Exception {
        Member zhang = createMember("成员A");
        LocalDate today = LocalDate.now();
        LocalDate firstDay = today.withDayOfMonth(1);

        IncomeRecord income = createIncome(zhang.id(), "at-fixed", "10000.00", firstDay);
        ExpenseRecord expense = createExpense(zhang.id(), "et-food", "at-demand", "200.00", today);

        HomeSummary afterAdd = summary();
        assertThat(afterAdd.totalAssets()).isEqualByComparingTo("9800.00");
        assertThat(afterAdd.assetCards().get(0).name()).isEqualTo("定期");
        assertThat(afterAdd.assetCards().get(0).amount()).isEqualByComparingTo("10000.00");
        assertThat(afterAdd.assetCards().get(1).amount()).isEqualByComparingTo("-200.00");
        assertThat(afterAdd.monthlyIncome()).isEqualByComparingTo("10000.00");
        assertThat(afterAdd.monthlyExpense()).isEqualByComparingTo("200.00");
        assertThat(afterAdd.net()).isEqualByComparingTo("9800.00");
        assertThat(afterAdd.expenseByType()).hasSize(1);
        assertThat(afterAdd.expenseByType().get(0).name()).isEqualTo("日常吃饭");
        assertThat(afterAdd.expenseByType().get(0).amount()).isEqualByComparingTo("200.00");

        // 修改收入金额：总资产与本月收入同步
        mvc.perform(put("/api/incomes/" + income.id())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new IncomeRequest(zhang.id(), "at-fixed",
                                new BigDecimal("12000.00"), firstDay, "调整"))))
                .andExpect(status().isOk());
        HomeSummary afterUpdate = summary();
        assertThat(afterUpdate.totalAssets()).isEqualByComparingTo("11800.00");
        assertThat(afterUpdate.monthlyIncome()).isEqualByComparingTo("12000.00");

        // 删除支出：柱状图清空，活期回到 0
        mvc.perform(delete("/api/expenses/" + expense.id()))
                .andExpect(status().isNoContent());
        HomeSummary afterDeleteExpense = summary();
        assertThat(afterDeleteExpense.monthlyExpense()).isEqualByComparingTo("0.00");
        assertThat(afterDeleteExpense.expenseByType()).isEmpty();
        assertThat(afterDeleteExpense.assetCards().get(1).amount()).isEqualByComparingTo("0.00");
        assertThat(afterDeleteExpense.totalAssets()).isEqualByComparingTo("12000.00");

        // 期初余额：只进资产，不影响本月收入
        mvc.perform(put("/api/opening-balances")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new OpeningBalanceRequest(
                                zhang.id(), "at-demand", new BigDecimal("500.00")))))
                .andExpect(status().isOk());
        HomeSummary afterOpening = summary();
        assertThat(afterOpening.assetCards().get(1).amount()).isEqualByComparingTo("500.00");
        assertThat(afterOpening.totalAssets()).isEqualByComparingTo("12500.00");
        assertThat(afterOpening.monthlyIncome()).isEqualByComparingTo("12000.00");

        // 删除成员：级联删除记录，主页归零
        mvc.perform(delete("/api/members/" + zhang.id()))
                .andExpect(status().isNoContent());
        HomeSummary afterDeleteMember = summary();
        assertThat(afterDeleteMember.totalAssets()).isEqualByComparingTo("0.00");
        assertThat(afterDeleteMember.memberCount()).isZero();
        assertThat(afterDeleteMember.monthlyIncome()).isEqualByComparingTo("0.00");

        mvc.perform(get("/api/incomes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @DisplayName("错误映射：400 / 404 / 409 都返回 JSON 错误体")
    void errorMapping() throws Exception {
        mvc.perform(post("/api/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("bad_request"))
                .andExpect(jsonPath("$.message").value("成员名称不能为空"));

        Member zhang = createMember("成员A");
        mvc.perform(post("/api/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new MemberRequest("成员A", "本人"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("conflict"));

        mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("请求内容不能为空"));

        mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new IncomeRequest(zhang.id(), "at-fixed",
                                new BigDecimal("0.00"), LocalDate.now(), null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("收入金额必须大于 0"));

        mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"memberId\":\"m-1\",\"assetTypeId\":\"at-fixed\",\"amount\":1.00,\"date\":\"2026-13-01\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{这不是JSON"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("bad_request"));

        mvc.perform(post("/api/incomes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new IncomeRequest("m-missing", "at-fixed",
                                new BigDecimal("1.00"), LocalDate.now(), null))))
                .andExpect(status().isNotFound());

        mvc.perform(put("/api/incomes/in-missing")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new IncomeRequest(zhang.id(), "at-fixed",
                                new BigDecimal("1.00"), LocalDate.now(), null))))
                .andExpect(status().isNotFound());

        mvc.perform(delete("/api/asset-types/at-fixed"))
                .andExpect(status().isConflict());

        mvc.perform(get("/api/home/summary").param("month", "2026-13"))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/incomes").param("month", "2026-13"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("明细接口：按成员与月份过滤，日期倒序")
    void monthAndMemberFiltering() throws Exception {
        Member zhang = createMember("成员A");
        Member li = createMember("成员B");
        createIncome(zhang.id(), "at-fixed", "10.00", LocalDate.of(2026, 11, 15));
        createIncome(zhang.id(), "at-fixed", "20.00", LocalDate.of(2026, 12, 1));
        createIncome(li.id(), "at-fixed", "30.00", LocalDate.of(2026, 12, 2));

        mvc.perform(get("/api/incomes").param("month", "2026-11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].date").value("2026-11-15"));

        mvc.perform(get("/api/incomes").param("memberId", zhang.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].date").value("2026-12-01"));

        mvc.perform(get("/api/expenses").param("memberId", li.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mvc.perform(get("/api/incomes").param("memberId", "m-missing"))
                .andExpect(status().isNotFound());
    }

    @Test
    @DisplayName("数据落盘：接口写入后能用 Java IO 从文件重新读回")
    void dataPersistedToJsonFile() throws Exception {
        Member zhang = createMember("成员A");
        createIncome(zhang.id(), "at-fixed", "66.60", LocalDate.of(2026, 12, 1));

        LedgerData reloaded = new JsonLedgerStore(DATA_DIR.toFile()).load();

        assertThat(reloaded.members()).extracting(Member::name).containsExactly("成员A");
        assertThat(reloaded.incomes()).hasSize(1);
        assertThat(reloaded.incomes().get(0).amount()).isEqualByComparingTo("66.60");
        assertThat(Files.readString(store.getDataFile().toPath(), StandardCharsets.UTF_8)).contains("成员A");
    }

    @Test
    @DisplayName("数据文件损坏：接口返回 500 与 storage_error，而不是 500 HTML 堆栈")
    void corruptFileReturnsStorageError() throws Exception {
        Files.createDirectories(DATA_DIR);
        Files.writeString(DATA_DIR.resolve("ledger.json"), "{损坏的数据", StandardCharsets.UTF_8);

        mvc.perform(get("/api/members"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.error").value("storage_error"));
    }

    @Test
    @DisplayName("期初余额接口：重复 PUT 覆盖同一条，GET 只返回当前成员")
    void openingBalanceUpsertEndpoint() throws Exception {
        Member zhang = createMember("成员A");
        Member li = createMember("成员B");

        mvc.perform(put("/api/opening-balances")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new OpeningBalanceRequest(
                                zhang.id(), "at-fixed", new BigDecimal("100.00")))))
                .andExpect(status().isOk());
        mvc.perform(put("/api/opening-balances")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsBytes(new OpeningBalanceRequest(
                                zhang.id(), "at-fixed", new BigDecimal("200.00")))))
                .andExpect(status().isOk());

        mvc.perform(get("/api/opening-balances").param("memberId", zhang.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        MvcResult balancesResult = mvc.perform(get("/api/opening-balances").param("memberId", zhang.id()))
                .andReturn();
        List<OpeningBalance> balances = mapper.readValue(
                balancesResult.getResponse().getContentAsString(StandardCharsets.UTF_8),
                new TypeReference<List<OpeningBalance>>() {
                });
        assertThat(balances.get(0).amount()).isEqualByComparingTo("200.00");

        mvc.perform(get("/api/opening-balances").param("memberId", li.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
