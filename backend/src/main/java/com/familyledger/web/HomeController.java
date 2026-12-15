package com.familyledger.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.ExpenseBreakdown;
import com.familyledger.dto.HomeSummary;
import com.familyledger.service.LedgerService;
import com.familyledger.service.StatisticsService;

@RestController
@RequestMapping("/api/home")
public class HomeController {

    private final LedgerService ledgerService;
    private final StatisticsService statisticsService;

    public HomeController(LedgerService ledgerService, StatisticsService statisticsService) {
        this.ledgerService = ledgerService;
        this.statisticsService = statisticsService;
    }

    /**
     * 主页汇总。month 省略时取当前自然月，格式 YYYY-MM；
     * 当前月只统计到「今天」，历史月份统计整月。
     */
    @GetMapping("/summary")
    public HomeSummary summary(@RequestParam(required = false) String month) {
        return statisticsService.summary(ledgerService.snapshot(), month);
    }

    /** 支出类型占比：period=year|month|day，date 省略时取今天。 */
    @GetMapping("/expense-breakdown")
    public ExpenseBreakdown expenseBreakdown(
            @RequestParam(required = false) String period,
            @RequestParam(required = false) String date) {
        return statisticsService.expenseBreakdown(ledgerService.snapshot(), period, date);
    }
}
