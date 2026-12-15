package com.familyledger.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.InstitutionRequest;
import com.familyledger.model.Institution;
import com.familyledger.service.LedgerService;

@RestController
@RequestMapping("/api/institutions")
public class InstitutionController {

    private final LedgerService service;

    public InstitutionController(LedgerService service) {
        this.service = service;
    }

    @GetMapping
    public List<Institution> list() {
        return service.institutions();
    }

    @PostMapping
    public ResponseEntity<Institution> create(@RequestBody(required = false) InstitutionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addInstitution(request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.deleteInstitution(id);
    }
}
