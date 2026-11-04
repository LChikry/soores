package com.soores.resources.internal;

import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

// One link = one resource (FR-SYS-02). 409 with the existing resource's id, so the web app can link to it.
// An ErrorResponseException: Spring MVC renders its ProblemDetail as it is.
class AlreadyAResourceException extends ErrorResponseException {

    AlreadyAResourceException(String resourceId) {
        super(HttpStatus.CONFLICT, problem(resourceId), null);
    }

    private static ProblemDetail problem(String resourceId) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "This link is already a resource");
        problem.setProperty("resourceId", resourceId);
        problem.setInstance(URI.create("/api/v1/resources/" + resourceId));
        return problem;
    }
}
