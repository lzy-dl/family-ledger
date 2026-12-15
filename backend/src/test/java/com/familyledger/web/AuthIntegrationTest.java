package com.familyledger.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** 登录、令牌保护与首次账号设置。 */
@SpringBootTest(properties = {"ledger.exit.enabled=false", "ledger.auth.enabled=true"})
@AutoConfigureMockMvc
class AuthIntegrationTest {

    private static final String INITIAL_PASSWORD = "init-pass-123";
    private static final String USERNAME = "成员A";
    private static final String NEW_PASSWORD = "new-pass-456";
    private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder();

    private static final Path DATA_DIR = createDataDir();

    private static Path createDataDir() {
        try {
            return Files.createTempDirectory("family-ledger-auth-");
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

    @BeforeEach
    void resetCredentials() throws IOException {
        writeCredentials("{\"username\":null,\"passwordHash\":\""
                + ENCODER.encode(INITIAL_PASSWORD)
                + "\",\"mustSetCredentials\":true,\"updatedAt\":\"2026-12-13T00:00:00+08:00\"}");
    }

    @AfterAll
    static void cleanup() throws IOException {
        try (Stream<Path> paths = Files.walk(DATA_DIR)) {
            paths.sorted((a, b) -> b.compareTo(a)).forEach(path -> {
                try {
                    Files.deleteIfExists(path);
                } catch (IOException ignored) {
                    // 尽力清理
                }
            });
        }
    }

    @Test
    @DisplayName("未登录访问业务接口返回 401")
    void rejectsAnonymousRequests() throws Exception {
        mvc.perform(get("/api/members"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("unauthorized"));
    }

    @Test
    @DisplayName("公开状态接口可匿名访问")
    void statusIsPublic() throws Exception {
        mvc.perform(get("/api/auth/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.initialized").value(false))
                .andExpect(jsonPath("$.mustSetCredentials").value(true))
                .andExpect(jsonPath("$.authenticated").value(false));
    }

    @Test
    @DisplayName("初始密码错误返回 401")
    void rejectsWrongInitialPassword() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("初始密码错误"));
    }

    @Test
    @DisplayName("初始密码登录后可访问业务接口，并被要求设置账号")
    void logsInWithInitialPassword() throws Exception {
        String token = login("{\"password\":\"" + INITIAL_PASSWORD + "\"}");

        mvc.perform(get("/api/members").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mvc.perform(get("/api/auth/status").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.mustSetCredentials").value(true))
                .andExpect(jsonPath("$.authenticated").value(true));
    }

    @Test
    @DisplayName("设置账号必须携带令牌")
    void setupRequiresToken() throws Exception {
        mvc.perform(post("/api/auth/setup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"newPassword\":\"" + NEW_PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("弱密码、重复初始密码会被拒绝")
    void rejectsWeakSetup() throws Exception {
        String token = login("{\"password\":\"" + INITIAL_PASSWORD + "\"}");

        mvc.perform(post("/api/auth/setup")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/auth/setup")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"newPassword\":\"" + INITIAL_PASSWORD + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("新密码不能与初始密码相同"));
    }

    @Test
    @DisplayName("设置账号后初始密码作废，新用户名密码可登录")
    void setupReplacesInitialPassword() throws Exception {
        String token = login("{\"password\":\"" + INITIAL_PASSWORD + "\"}");

        mvc.perform(post("/api/auth/setup")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"newPassword\":\"" + NEW_PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustSetCredentials").value(false));

        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"password\":\"" + INITIAL_PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());

        String newToken = login("{\"username\":\"" + USERNAME + "\",\"password\":\"" + NEW_PASSWORD + "\"}");
        mvc.perform(get("/api/members").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk());

        String stored = Files.readString(DATA_DIR.resolve("auth.json"), StandardCharsets.UTF_8);
        assertThat(stored).doesNotContain(NEW_PASSWORD);
        assertThat(stored).contains("$2a$");
        assertThat(stored).contains(USERNAME);
    }

    private void writeCredentials(String json) throws IOException {
        Files.createDirectories(DATA_DIR);
        Files.writeString(DATA_DIR.resolve("auth.json"), json, StandardCharsets.UTF_8);
        Files.deleteIfExists(DATA_DIR.resolve("auth.json.tmp"));
    }

    @Test
    @DisplayName("重置密码：需令牌、校验原密码、成功后旧密码失效新密码可登录")
    void resetsPassword() throws Exception {
        String token = login("{\"password\":\"" + INITIAL_PASSWORD + "\"}");
        mvc.perform(post("/api/auth/setup")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"newPassword\":\"" + NEW_PASSWORD + "\"}"))
                .andExpect(status().isOk());

        mvc.perform(post("/api/auth/password/reset")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalPassword\":\"" + NEW_PASSWORD + "\",\"newPassword\":\"third-pass-789\"}"))
                .andExpect(status().isUnauthorized());

        mvc.perform(post("/api/auth/password/reset")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalPassword\":\"wrong\",\"newPassword\":\"third-pass-789\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("原密码错误"));

        mvc.perform(post("/api/auth/password/reset")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalPassword\":\"" + NEW_PASSWORD + "\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/auth/password/reset")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalPassword\":\"" + NEW_PASSWORD + "\",\"newPassword\":\"third-pass-789\"}"))
                .andExpect(status().isOk());

        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + USERNAME + "\",\"password\":\"" + NEW_PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized());

        String newToken = login("{\"username\":\"" + USERNAME + "\",\"password\":\"third-pass-789\"}");
        mvc.perform(get("/api/members").header("Authorization", "Bearer " + newToken))
                .andExpect(status().isOk());
    }

    private String login(String body) throws Exception {
        MvcResult result = mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode node = mapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return node.get("token").asText();
    }
}
