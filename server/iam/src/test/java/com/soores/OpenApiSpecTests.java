package com.soores;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

// This service's part of the API contract, and the web app's merged copy (see OpenApiContract).
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class OpenApiSpecTests {

    @LocalServerPort
    int port;

    @Test
    void theContractIsUpToDate() throws Exception {
        OpenApiContract.check(port);
    }
}
