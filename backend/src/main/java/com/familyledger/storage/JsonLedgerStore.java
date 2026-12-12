package com.familyledger.storage;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.familyledger.model.LedgerData;

/**
 * 用 Java IO 流读写 data/ledger.json。
 *
 * <p>保存顺序：写 ledger.json.tmp → 复制旧文件到 ledger.json.bak → 删除旧文件 → 重命名临时文件。
 * 中途失败会把备份复制回来，尽最大努力保证数据不丢。</p>
 */
@Component
public class JsonLedgerStore {

    private static final String DATA_FILE = "ledger.json";
    private static final String BACKUP_FILE = "ledger.json.bak";
    private static final String TEMP_FILE = "ledger.json.tmp";

    private final File dataFile;
    private final File backupFile;
    private final File tempFile;
    private final ObjectMapper mapper;
    private final Object ioLock = new Object();

    @Autowired
    public JsonLedgerStore(@Value("${ledger.data-dir}") String dataDir) {
        this(new File(dataDir));
    }

    public JsonLedgerStore(File directory) {
        File dir = Objects.requireNonNull(directory, "数据目录不能为空");
        this.dataFile = new File(dir, DATA_FILE);
        this.backupFile = new File(dir, BACKUP_FILE);
        this.tempFile = new File(dir, TEMP_FILE);
        this.mapper = JsonMapper.builder()
                .addModule(new JavaTimeModule())
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
        this.mapper.enable(SerializationFeature.INDENT_OUTPUT);
    }

    /** 数据文件是否已经存在（用于首次启动时写入默认类型）。 */
    public boolean exists() {
        synchronized (ioLock) {
            return dataFile.isFile();
        }
    }

    public File getDataFile() {
        return dataFile;
    }

    public File getBackupFile() {
        return backupFile;
    }

    /**
     * 读取数据文件。文件不存在或长度为 0 视为空账本；
     * 内容不是合法 JSON 时抛出 {@link StorageException}，由上层决定如何提示用户。
     */
    public LedgerData load() {
        synchronized (ioLock) {
            if (!dataFile.exists()) {
                return LedgerData.empty();
            }
            if (dataFile.isDirectory()) {
                throw new StorageException("数据文件路径异常（是目录而不是文件）：" + dataFile.getAbsolutePath());
            }
            if (dataFile.length() == 0L) {
                return LedgerData.empty();
            }
            try (FileInputStream input = new FileInputStream(dataFile);
                 Reader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
                LedgerData data = mapper.readValue(reader, LedgerData.class);
                return data == null ? LedgerData.empty() : data;
            } catch (JsonProcessingException e) {
                throw new StorageException("数据文件内容损坏，请检查或恢复备份：" + dataFile.getAbsolutePath(), e);
            } catch (IOException e) {
                throw new StorageException("读取数据文件失败：" + dataFile.getAbsolutePath(), e);
            }
        }
    }

    /** 原子感保存：先写临时文件，再轮换旧文件为备份。 */
    public void save(LedgerData data) {
        if (data == null) {
            throw new StorageException("待保存的数据不能为空");
        }
        synchronized (ioLock) {
            File dir = dataFile.getParentFile();
            if (dir != null && !dir.exists() && !dir.mkdirs()) {
                throw new StorageException("无法创建数据目录：" + dir.getAbsolutePath());
            }
            try {
                writeText(tempFile, mapper.writeValueAsString(data));
                if (dataFile.exists()) {
                    copy(dataFile, backupFile);
                }
                if (dataFile.exists() && !dataFile.delete()) {
                    throw new IOException("无法替换旧数据文件");
                }
                if (!tempFile.renameTo(dataFile)) {
                    throw new IOException("无法将临时文件重命名为数据文件");
                }
            } catch (IOException | RuntimeException e) {
                restoreFromBackup();
                if (e instanceof StorageException storageException) {
                    throw storageException;
                }
                throw new StorageException("保存数据失败：" + dataFile.getAbsolutePath(), e);
            }
        }
    }

    private void writeText(File target, String content) throws IOException {
        try (FileOutputStream output = new FileOutputStream(target);
             Writer writer = new BufferedWriter(new OutputStreamWriter(output, StandardCharsets.UTF_8))) {
            writer.write(content);
            writer.flush();
            output.getFD().sync();
        }
    }

    private void copy(File source, File target) throws IOException {
        try (FileInputStream input = new FileInputStream(source);
             FileOutputStream output = new FileOutputStream(target)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
            }
            output.getFD().sync();
        }
    }

    private void restoreFromBackup() {
        if (!dataFile.exists() && backupFile.isFile()) {
            try {
                copy(backupFile, dataFile);
            } catch (IOException ignored) {
                // 备份恢复失败时保留备份文件本身，交由用户手工处理
            }
        }
    }
}
