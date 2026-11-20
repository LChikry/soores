package com.soores.catalog;

import com.soores.catalog.internal.SubjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// The only catalog class other modules call: lets curation check a subject id before saving a guide or a path.
@Service
public class SubjectDirectory {

    private final SubjectRepository subjects;

    public SubjectDirectory(SubjectRepository subjects) {
        this.subjects = subjects;
    }

    @Transactional(readOnly = true)
    public boolean exists(String subjectId) {
        return subjectId != null && subjects.existsById(subjectId);
    }
}
