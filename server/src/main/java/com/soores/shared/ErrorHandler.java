package com.soores.shared;

import java.util.Map;
import java.util.TreeMap;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

// One JSON error format for every module.
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE) // ahead of Spring Boot's own handler, which doesn't say which field is wrong
public class ErrorHandler {

    // A @Valid request failed: tell the form which fields to fix, e.g. "errors": {"email": "must be a well-formed..."}
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail invalidFields(MethodArgumentNotValidException e) {
        Map<String, String> errors = new TreeMap<>();
        e.getBindingResult().getFieldErrors()
                .forEach(field -> errors.putIfAbsent(field.getField(), field.getDefaultMessage()));
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Some fields are invalid");
        problem.setProperty("errors", errors);
        return problem;
    }

    // The database refused the row, e.g. a subjectId that doesn't exist (foreign key).
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail invalidReference(DataIntegrityViolationException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                "A referenced record does not exist (check the subjectId), or the data conflicts with an existing record");
    }

    // The same answer for a wrong password and an unknown email, so nobody can test which emails have accounts.
    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail signInFailed(AuthenticationException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Wrong email or password");
    }
}
