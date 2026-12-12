package com.familyledger.web;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.OpeningBalanceRequest;
import com.familyledger.model.OpeningBalance;
import com.familyledger.service.LedgerService;

@RestController
@RequestMapping("/api/opening-balances")
public class OpeningBalanceController {

    private final LedgerService service;

    public OpeningBalanceController(LedgerService service) {
        this.service = service;
    }

    @GetMapping
    public List<OpeningBalance> list(@RequestParam(required = false) String memberId) {
        return service.openingBalances(memberId);
    }

    @PutMapping
    public OpeningBalance upsert(@RequestBody(required = false) OpeningBalanceRequest request) {
        return service.setOpeningBalance(request);
    }
}
