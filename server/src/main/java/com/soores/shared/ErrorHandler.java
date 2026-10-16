package com.soores.shared;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

// One JSON error format for every module.
@RestControllerAdvice
public class ErrorHandler {

    // The database refused the row, e.g. a subjectId that doesn't exist (foreign key).
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail invalidReference(DataIntegrityViolationException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "A referenced record does not exist (check the subjectId), or the data conflicts with an existing record");
    }
}
