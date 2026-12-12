package com.familyledger.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.TypeRequest;
import com.familyledger.model.AssetType;
import com.familyledger.model.ExpenseType;
import com.familyledger.service.LedgerService;

/** 资产类型与支出类型的管理接口。 */
@RestController
public class TypeController {

    private final LedgerService service;

    public TypeController(LedgerService service) {
        this.service = service;
    }

    // ------------------------------------------------------------------ 资产类型

    @GetMapping("/api/asset-types")
    public List<AssetType> listAssetTypes() {
        return service.assetTypes();
    }

    @PostMapping("/api/asset-types")
    public ResponseEntity<AssetType> createAssetType(@RequestBody(required = false) TypeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addAssetType(request));
    }

    @DeleteMapping("/api/asset-types/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAssetType(@PathVariable String id) {
        service.deleteAssetType(id);
    }

    // ------------------------------------------------------------------ 支出类型

    @GetMapping("/api/expense-types")
    public List<ExpenseType> listExpenseTypes() {
        return service.expenseTypes();
    }

    @PostMapping("/api/expense-types")
    public ResponseEntity<ExpenseType> createExpenseType(@RequestBody(required = false) TypeRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addExpenseType(request));
    }

    @DeleteMapping("/api/expense-types/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExpenseType(@PathVariable String id) {
        service.deleteExpenseType(id);
    }
}
