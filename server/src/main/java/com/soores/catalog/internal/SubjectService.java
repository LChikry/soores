package com.soores.catalog.internal;

import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SubjectService {

    private final SubjectRepository subjects;

    public SubjectService(SubjectRepository subjects) {
        this.subjects = subjects;
    }

    public List<Subject> findAll() {
        return subjects.findAll(Sort.by("name"));
    }

    @Transactional(readOnly = true)
    public Subject get(String id) {
        return subjects.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Subject not found"));
    }

    @Transactional
    public Subject create(String name) {
        String clean = name.trim();
        if (subjects.existsByNameIgnoreCase(clean)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Subject already exists");
        }
        return subjects.save(new Subject(clean));
    }
}
