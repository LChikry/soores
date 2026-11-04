package com.soores.shared;

// A value that must be unique already exists (a taken email, a taken username). ErrorHandler answers 409 with the
// same "errors": {field: message} shape as a validation error, so a form can show it next to the right field.
public class FieldConflictException extends RuntimeException {
    private final String field;

    public FieldConflictException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String field() {
        return field;
    }
}
