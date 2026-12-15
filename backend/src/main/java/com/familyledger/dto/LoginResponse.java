package com.familyledger.dto;

public record LoginResponse(String token, boolean mustSetCredentials) {
}
