package com.familyledger.web;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.AuthStatus;
import com.familyledger.dto.LoginRequest;
import com.familyledger.dto.LoginResponse;
import com.familyledger.dto.PasswordResetRequest;
import com.familyledger.dto.SetupRequest;
import com.familyledger.service.AuthService;

/** 登录、状态与首次账号设置。 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/status")
    public AuthStatus status(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return authService.status(bearer(authorization));
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    public LoginResponse login(@RequestBody LoginRequest request) {
        return authService.login(request.username(), request.password());
    }

    @PostMapping(value = "/setup", consumes = MediaType.APPLICATION_JSON_VALUE)
    public AuthStatus setup(@RequestBody SetupRequest request) {
        return authService.setup(request.username(), request.newPassword());
    }

    /** “本人”成员编辑里重置登录密码；需要已登录令牌。 */
    @PostMapping(value = "/password/reset", consumes = MediaType.APPLICATION_JSON_VALUE)
    public AuthStatus resetPassword(@RequestBody PasswordResetRequest request) {
        authService.resetPassword(request.originalPassword(), request.newPassword());
        return new AuthStatus(true, false, true);
    }

    static String bearer(String header) {
        if (header == null || !header.startsWith("Bearer ")) {
            return null;
        }
        String token = header.substring("Bearer ".length()).trim();
        return token.isEmpty() ? null : token;
    }
}
