package com.familyledger.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * 打包成 jar 后，用前端路由直接刷新页面时回退到 index.html。
 * 开发模式下前端由 Vite 提供，这里不会用到。
 */
@Controller
public class SpaController {

    @GetMapping({"/", "/login", "/setup", "/members", "/income", "/expenses"})
    public String index() {
        return "forward:/index.html";
    }
}
