package com.familyledger.dto;

public record PasswordResetRequest(String originalPassword, String newPassword) {
}
