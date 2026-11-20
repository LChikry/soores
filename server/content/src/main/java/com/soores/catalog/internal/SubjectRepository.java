package com.soores.catalog.internal;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SubjectRepository extends JpaRepository<Subject,String>{
    boolean existsByNameIgnoreCase(String name); //SELECT ... FROM subjects WHERE LOWER(subject_name) = LOWER('Programming')
}