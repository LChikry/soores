package com.soores.shared;

import java.util.Map;
import org.springframework.http.HttpStatus;

// A business error the web app must recognise: problem details plus a stable `code` it can translate
// (blocked, own_content, stale_version, already_reported, banned, incomplete). `properties` adds fields such as
// the reason of a ban or field errors.
public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final String code;
    private final Map<String, Object> properties;

    public ApiException(HttpStatus status, String code, String detail) {
        this(status, code, detail, Map.of());
    }

    public ApiException(HttpStatus status, String code, String detail, Map<String, Object> properties) {
        super(detail);
        this.status = status;
        this.code = code;
        this.properties = properties;
    }

    public HttpStatus status() { return status; }
    public String code() { return code; }
    public Map<String, Object> properties() { return properties; }
}
