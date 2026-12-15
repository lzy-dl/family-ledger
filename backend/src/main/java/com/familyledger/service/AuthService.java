package com.familyledger.service;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import com.familyledger.dto.AuthStatus;
import com.familyledger.dto.LoginResponse;
import com.familyledger.error.BadRequestException;
import com.familyledger.error.UnauthorizedException;
import com.familyledger.model.AuthCredentials;
import com.familyledger.storage.AuthStore;

/** 登录与首次账号设置；密码只以 bcrypt 哈希写入 data/auth.json。 */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String PASSWORD_CHARS =
            "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final int INITIAL_PASSWORD_LENGTH = 16;
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 72;

    private final AuthStore store;
    private final TokenStore tokens;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();
    private final Object lock = new Object();

    public AuthService(AuthStore store, TokenStore tokens) {
        this.store = store;
        this.tokens = tokens;
    }

    public AuthStatus status(String token) {
        AuthCredentials credentials = current();
        return new AuthStatus(
                credentials.initialized(),
                credentials.mustSetCredentials(),
                tokens.isValid(token));
    }

    /** 首次登录只校验一次性初始密码（用户名忽略）；之后同时校验用户名与密码。 */
    public LoginResponse login(String username, String password) {
        AuthCredentials credentials = current();
        String raw = password == null ? "" : password;
        if (credentials.mustSetCredentials()) {
            if (!matches(raw, credentials.passwordHash())) {
                throw new UnauthorizedException("初始密码错误");
            }
            return new LoginResponse(tokens.issue(null), true);
        }
        String name = username == null ? "" : username.trim();
        if (!name.equals(credentials.username()) || !matches(raw, credentials.passwordHash())) {
            throw new UnauthorizedException("用户名或密码错误");
        }
        return new LoginResponse(tokens.issue(credentials.username()), false);
    }

    /** 首次登录后设置用户名与新密码；成功后初始密码立即作废。 */
    public AuthStatus setup(String username, String newPassword) {
        synchronized (lock) {
            AuthCredentials credentials = current();
            if (!credentials.mustSetCredentials()) {
                throw new BadRequestException("账号已设置，不能重复初始化");
            }
            String name = username == null ? "" : username.trim();
            if (name.length() < 2 || name.length() > 20) {
                throw new BadRequestException("用户名需为 2–20 个字符");
            }
            String raw = newPassword == null ? "" : newPassword;
            if (raw.length() < MIN_PASSWORD_LENGTH) {
                throw new BadRequestException("密码至少 8 位");
            }
            if (raw.length() > MAX_PASSWORD_LENGTH) {
                throw new BadRequestException("密码不能超过 72 位");
            }
            if (matches(raw, credentials.passwordHash())) {
                throw new BadRequestException("新密码不能与初始密码相同");
            }
            store.save(new AuthCredentials(name, encoder.encode(raw), false, now()));
            log.info("已设置登录账号：{}", name);
            return new AuthStatus(true, false, true);
        }
    }

    private boolean matches(String raw, String hash) {
        return hash != null && !hash.isBlank() && encoder.matches(raw, hash);
    }

    /** “本人”编辑里的重置密码：校验原密码后更新哈希，用户名不变，当前登录继续有效。 */
    public void resetPassword(String originalPassword, String newPassword) {
        synchronized (lock) {
            AuthCredentials credentials = current();
            if (credentials.mustSetCredentials()) {
                throw new BadRequestException("请先完成账号设置，再重置密码");
            }
            String original = originalPassword == null ? "" : originalPassword;
            if (!matches(original, credentials.passwordHash())) {
                throw new BadRequestException("原密码错误");
            }
            String next = newPassword == null ? "" : newPassword;
            if (next.length() < MIN_PASSWORD_LENGTH) {
                throw new BadRequestException("新密码至少 8 位");
            }
            if (next.length() > MAX_PASSWORD_LENGTH) {
                throw new BadRequestException("新密码不能超过 72 位");
            }
            if (next.equals(original)) {
                throw new BadRequestException("新密码不能与原密码相同");
            }
            store.save(new AuthCredentials(credentials.username(), encoder.encode(next), false, now()));
            log.info("登录密码已重置：{}", credentials.username());
        }
    }

    private AuthCredentials current() {
        AuthCredentials credentials = store.load();
        if (credentials != null) {
            return credentials;
        }
        synchronized (lock) {
            AuthCredentials again = store.load();
            if (again != null) {
                return again;
            }
            String initialPassword = generateInitialPassword();
            store.save(new AuthCredentials(null, encoder.encode(initialPassword), true, now()));
            log.warn("未找到 auth.json，已生成一次性初始密码：{}（登录后请立即设置账号）", initialPassword);
            return store.load();
        }
    }

    private String generateInitialPassword() {
        StringBuilder builder = new StringBuilder(INITIAL_PASSWORD_LENGTH);
        for (int i = 0; i < INITIAL_PASSWORD_LENGTH; i++) {
            builder.append(PASSWORD_CHARS.charAt(random.nextInt(PASSWORD_CHARS.length())));
        }
        return builder.toString();
    }

    private static String now() {
        return OffsetDateTime.now().format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
    }
}
