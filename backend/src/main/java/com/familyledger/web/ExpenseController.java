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

import com.familyledger.dto.ExpenseRequest;
import com.familyledger.model.ExpenseRecord;
import com.familyledger.service.LedgerService;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final LedgerService service;

    public ExpenseController(LedgerService service) {
        this.service = service;
    }

    @GetMapping
    public List<ExpenseRecord> list(
            @RequestParam(required = false) String memberId,
            @RequestParam(required = false) String month) {
        return service.expenses(memberId, month);
    }

    @PostMapping
    public ResponseEntity<ExpenseRecord> create(@RequestBody(required = false) ExpenseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addExpense(request));
    }

    @PutMapping("/{id}")
    public ExpenseRecord update(@PathVariable String id, @RequestBody(required = false) ExpenseRequest request) {
        return service.updateExpense(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.deleteExpense(id);
    }
}
