package com.familyledger.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.IncomeRequest;
import com.familyledger.model.IncomeRecord;
import com.familyledger.service.LedgerService;

@RestController
@RequestMapping("/api/incomes")
public class IncomeController {

    private final LedgerService service;

    public IncomeController(LedgerService service) {
        this.service = service;
    }

    @GetMapping
    public List<IncomeRecord> list(
            @RequestParam(required = false) String memberId,
            @RequestParam(required = false) String month) {
        return service.incomes(memberId, month);
    }

    @PostMapping
    public ResponseEntity<IncomeRecord> create(@RequestBody(required = false) IncomeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addIncome(request));
    }

    @PutMapping("/{id}")
    public IncomeRecord update(@PathVariable String id, @RequestBody(required = false) IncomeRequest request) {
        return service.updateIncome(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.deleteIncome(id);
    }
}
