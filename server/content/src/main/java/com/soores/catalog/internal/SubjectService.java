package com.soores.catalog.internal;

import com.soores.shared.FieldConflictException;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// The subjects taxonomy (FR-ADM-02). Release 2: only administrators create and rename subjects (SecurityConfig).
@Service
public class SubjectService {

    private final SubjectRepository subjects;

    public SubjectService(SubjectRepository subjects) {
        this.subjects = subjects;
    }

    @Transactional(readOnly = true)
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
            throw new FieldConflictException("name", "A subject with this name already exists");
        }
        return subjects.save(new Subject(clean));
    }

    // 409 when another subject already has the name (ignoring case).
    @Transactional
    public Subject rename(String id, String name) {
        Subject subject = get(id);
        String clean = name.trim();
        if (!clean.equalsIgnoreCase(subject.getName()) && subjects.existsByNameIgnoreCase(clean)) {
            throw new FieldConflictException("name", "A subject with this name already exists");
        }
        subject.rename(clean);
        try {
            return subjects.saveAndFlush(subject);
        } catch (DataIntegrityViolationException e) {
            throw new FieldConflictException("name", "A subject with this name already exists");
        }
    }
}
