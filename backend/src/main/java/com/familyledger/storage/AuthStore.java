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
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.familyledger.model.AuthCredentials;

/** 用 Java IO 流读写 data/auth.json；写入先落临时文件再替换。 */
@Component
public class AuthStore {

    private static final String FILE_NAME = "auth.json";

    private final File dataDir;
    private final File authFile;
    private final ObjectMapper mapper;
    private final Object lock = new Object();

    @Autowired
    public AuthStore(@Value("${ledger.data-dir}") String dataDir) {
        this(new File(dataDir));
    }

    public AuthStore(File dataDir) {
        this.dataDir = dataDir;
        this.authFile = new File(dataDir, FILE_NAME);
        this.mapper = JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
        this.mapper.enable(SerializationFeature.INDENT_OUTPUT);
    }

    public File getAuthFile() {
        return authFile;
    }

    /** 文件不存在时返回 null（由 AuthService 决定是否生成初始密码）。 */
    public AuthCredentials load() {
        synchronized (lock) {
            if (!authFile.isFile()) {
                return null;
            }
            try (Reader reader = new BufferedReader(new InputStreamReader(
                    new FileInputStream(authFile), StandardCharsets.UTF_8))) {
                return mapper.readValue(reader, AuthCredentials.class);
            } catch (JsonProcessingException e) {
                throw new StorageException("登录凭证文件损坏：" + authFile.getAbsolutePath(), e);
            } catch (IOException e) {
                throw new StorageException("读取登录凭证失败：" + authFile.getAbsolutePath(), e);
            }
        }
    }

    public void save(AuthCredentials credentials) {
        File temp = new File(dataDir, FILE_NAME + ".tmp");
        synchronized (lock) {
            if (dataDir != null && !dataDir.exists() && !dataDir.mkdirs()) {
                throw new StorageException("无法创建数据目录：" + dataDir.getAbsolutePath());
            }
            try {
                try (Writer writer = new BufferedWriter(new OutputStreamWriter(
                        new FileOutputStream(temp), StandardCharsets.UTF_8))) {
                    writer.write(mapper.writeValueAsString(credentials));
                }
                Files.move(temp.toPath(), authFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException e) {
                throw new StorageException("保存登录凭证失败：" + authFile.getAbsolutePath(), e);
            }
        }
    }
}
