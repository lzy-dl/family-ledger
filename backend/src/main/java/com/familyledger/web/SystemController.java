package com.familyledger.web;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.ApiError;
import com.familyledger.dto.ExitResponse;
import com.familyledger.service.ShutdownService;

import jakarta.servlet.http.HttpServletRequest;

/** 本机退出接口：只接受回环地址发起的 JSON POST，避免局域网内其他设备关闭服务。 */
@RestController
@RequestMapping("/api/system")
public class SystemController {

    private final ShutdownService shutdownService;

    public SystemController(ShutdownService shutdownService) {
        this.shutdownService = shutdownService;
    }

    @PostMapping(value = "/exit", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Object> exit(HttpServletRequest request) {
        if (!isLoopback(request.getRemoteAddr())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(new ApiError("forbidden", "只允许在本机退出程序"));
        }
        shutdownService.requestShutdown();
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(new ExitResponse("shutting_down"));
    }

    static boolean isLoopback(String address) {
        if (address == null) {
            return false;
        }
        return "127.0.0.1".equals(address)
                || "::1".equals(address)
                || "0:0:0:0:0:0:0:1".equals(address)
                || "::ffff:127.0.0.1".equalsIgnoreCase(address);
    }
}
