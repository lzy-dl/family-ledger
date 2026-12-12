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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.familyledger.dto.MemberRequest;
import com.familyledger.model.Member;
import com.familyledger.service.LedgerService;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final LedgerService service;

    public MemberController(LedgerService service) {
        this.service = service;
    }

    @GetMapping
    public List<Member> list() {
        return service.members();
    }

    @PostMapping
    public ResponseEntity<Member> create(@RequestBody(required = false) MemberRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addMember(request));
    }

    @PutMapping("/{id}")
    public Member update(@PathVariable String id, @RequestBody(required = false) MemberRequest request) {
        return service.updateMember(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) {
        service.deleteMember(id);
    }
}
