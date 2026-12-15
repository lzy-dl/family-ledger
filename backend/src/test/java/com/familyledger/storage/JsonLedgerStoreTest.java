package com.familyledger.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.familyledger.model.AssetType;
import com.familyledger.model.ExpenseRecord;
import com.familyledger.model.ExpenseType;
import com.familyledger.model.IncomeRecord;
import com.familyledger.model.Institution;
import com.familyledger.model.LedgerData;
import com.familyledger.model.Member;
import com.familyledger.model.OpeningBalance;

/** Java IO 存储层：缺失文件、空文件、损坏文件、NULL 处理、备份轮换、往返一致性。 */
class JsonLedgerStoreTest {

    @TempDir
    Path tempDir;

    private JsonLedgerStore store;

    @BeforeEach
    void setUp() {
        store = new JsonLedgerStore(tempDir.toFile());
    }

    private static LedgerData sample(String memberName) {
        return new LedgerData(
                List.of(new Member("m-1", memberName, "本人")),
                List.of(new AssetType("at-fixed", "定期", true, 1)),
                List.of(new ExpenseType("et-food", "日常吃饭", true, 1)),
                List.of(new IncomeRecord("in-1", "m-1", "at-fixed",
                        new BigDecimal("1000.00"), LocalDate.of(2026, 12, 1), "工资")),
                List.of(new ExpenseRecord("ex-1", "m-1", "et-food", "at-fixed",
                        new BigDecimal("25.50"), LocalDate.of(2026, 12, 2), "午饭")),
                List.of(new OpeningBalance("m-1", "at-fixed", new BigDecimal("5000.00"))));
    }

    @Test
    @DisplayName("文件不存在：返回空账本，exists 为 false")
    void loadMissingFile() {
        assertThat(store.exists()).isFalse();
        LedgerData data = store.load();
        assertThat(data.members()).isEmpty();
        assertThat(data.assetTypes()).isEmpty();
        assertThat(data.incomes()).isEmpty();
    }

    @Test
    @DisplayName("空文件（0 字节）：按空账本处理")
    void loadEmptyFile() throws IOException {
        Files.writeString(store.getDataFile().toPath(), "", StandardCharsets.UTF_8);

        assertThat(store.load().members()).isEmpty();
    }

    @Test
    @DisplayName("保存后可完整读回（含中文、金额、日期）")
    void saveThenLoadRoundTrip() {
        store.save(sample("成员A"));

        LedgerData loaded = store.load();
        assertThat(loaded).isEqualTo(sample("成员A"));
        assertThat(loaded.members().get(0).name()).isEqualTo("成员A");
        assertThat(loaded.incomes().get(0).date()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(loaded.incomes().get(0).amount()).isEqualByComparingTo("1000.00");
        assertThat(store.exists()).isTrue();
    }

    @Test
    @DisplayName("首次保存不产生备份；第二次保存把旧内容写入 .bak")
    void backupRotatesPreviousContent() throws IOException {
        store.save(sample("成员A"));
        assertThat(store.getBackupFile()).doesNotExist();

        store.save(sample("成员B"));

        assertThat(store.getBackupFile()).isFile();
        assertThat(store.load().members().get(0).name()).isEqualTo("成员B");
        String backup = Files.readString(store.getBackupFile().toPath(), StandardCharsets.UTF_8);
        assertThat(backup).contains("成员A").doesNotContain("成员B");
    }

    @Test
    @DisplayName("JSON 损坏：抛出 StorageException，提示可恢复备份")
    void loadCorruptFile() throws IOException {
        Files.writeString(store.getDataFile().toPath(), "{ 这不是 JSON", StandardCharsets.UTF_8);

        assertThatThrownBy(() -> store.load())
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("损坏");
    }

    @Test
    @DisplayName("数据文件路径是目录：抛出 StorageException")
    void loadWhenPathIsDirectory() throws IOException {
        Files.createDirectory(store.getDataFile().toPath());

        assertThatThrownBy(() -> store.load())
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("路径异常");
    }

    @Test
    @DisplayName("保存 null：抛出 StorageException（NULL 值）")
    void saveNullRejected() {
        assertThatThrownBy(() -> store.save(null))
                .isInstanceOf(StorageException.class)
                .hasMessageContaining("不能为空");
    }

    @Test
    @DisplayName("JSON 中 null 列表与 null 元素：归一化为空列表")
    void nullListsAndElementsAreNormalized() throws IOException {
        Files.writeString(store.getDataFile().toPath(), """
                {
                  "members": null,
                  "assetTypes": [null],
                  "expenseTypes": [],
                  "incomes": null,
                  "expenses": null,
                  "openingBalances": null
                }
                """, StandardCharsets.UTF_8);

        LedgerData data = store.load();
        assertThat(data.members()).isEmpty();
        assertThat(data.assetTypes()).isEmpty();
        assertThat(data.expenseTypes()).isEmpty();
        assertThat(data.incomes()).isEmpty();
        assertThat(data.expenses()).isEmpty();
        assertThat(data.openingBalances()).isEmpty();
    }

    @Test
    @DisplayName("JSON 字面量 null：按空账本处理")
    void nullRootIsEmpty() throws IOException {
        Files.writeString(store.getDataFile().toPath(), "null", StandardCharsets.UTF_8);

        assertThat(store.load()).isEqualTo(LedgerData.empty());
    }

    @Test
    @DisplayName("未知字段被忽略，不影响读取（向后兼容）")
    void unknownFieldsIgnored() throws IOException {
        Files.writeString(store.getDataFile().toPath(), """
                {
                  "futureField": 123,
                  "members": [{"id":"m-1","name":"成员A","role":"本人","extra":true}]
                }
                """, StandardCharsets.UTF_8);

        assertThat(store.load().members()).hasSize(1);
        assertThat(store.load().members().get(0).name()).isEqualTo("成员A");
    }

    @Test
    @DisplayName("保存到不存在的多级目录：自动创建目录")
    void saveCreatesMissingDirectories() {
        Path nested = tempDir.resolve("a").resolve("b");
        JsonLedgerStore nestedStore = new JsonLedgerStore(nested.toFile());

        nestedStore.save(LedgerData.empty());

        assertThat(nestedStore.getDataFile()).isFile();
    }

    @Test
    @DisplayName("UTF-8 往返：中文、emoji 均不丢失")
    void unicodeRoundTrip() {
        LedgerData data = new LedgerData(
                List.of(new Member("m-1", "妈妈👩", "配偶")),
                List.of(), List.of(), List.of(), List.of(), List.of());

        store.save(data);

        assertThat(store.load().members().get(0).name()).isEqualTo("妈妈👩");
    }

    @Test
    @DisplayName("金融机构与记录/期初的 institutionId 可完整往返")
    void institutionRoundTrip() {
        LedgerData data = new LedgerData(
                List.of(new Member("m-1", "成员A", "本人")),
                List.of(new Institution("inst-1", "招商银行", 1)),
                List.of(new AssetType("at-fixed", "定期", true, 1)),
                List.of(),
                List.of(new IncomeRecord("in-1", "m-1", "inst-1", "at-fixed",
                        new BigDecimal("100.00"), LocalDate.of(2026, 12, 1), "工资")),
                List.of(),
                List.of(new OpeningBalance("m-1", "inst-1", "at-fixed", new BigDecimal("500.00"))));

        store.save(data);

        LedgerData loaded = store.load();
        assertThat(loaded).isEqualTo(data);
        assertThat(loaded.institutions().get(0).name()).isEqualTo("招商银行");
        assertThat(loaded.incomes().get(0).institutionId()).isEqualTo("inst-1");
        assertThat(loaded.openingBalances().get(0).institutionId()).isEqualTo("inst-1");
    }

    @Test
    @DisplayName("旧数据没有 institutions / institutionId 时按未分配加载")
    void legacyDataWithoutInstitutionsLoads() throws IOException {
        Files.writeString(store.getDataFile().toPath(), """
                {
                  "members": [{"id":"m-1","name":"成员A","role":"本人"}],
                  "assetTypes": [{"id":"at-fixed","name":"定期","builtIn":true,"order":1}],
                  "expenseTypes": [],
                  "incomes": [{"id":"in-1","memberId":"m-1","assetTypeId":"at-fixed",
                               "amount":100.00,"date":"2026-12-01","note":""}],
                  "expenses": [],
                  "openingBalances": []
                }
                """, StandardCharsets.UTF_8);

        LedgerData loaded = store.load();

        assertThat(loaded.institutions()).isEmpty();
        assertThat(loaded.incomes()).hasSize(1);
        assertThat(loaded.incomes().get(0).institutionId()).isNull();
    }
}
