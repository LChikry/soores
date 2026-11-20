package com.soores;

import com.soores.resources.internal.metadata.MetadataFetchers;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

// This service's part of the API contract, and the web app's merged copy (see OpenApiContract).
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestInfrastructure.class)
class OpenApiSpecTests {

    @MockitoBean
    MetadataFetchers fetchers; // the same mocks as the other test classes: one shared Spring context

    @LocalServerPort
    int port;

    @Test
    void theContractIsUpToDate() throws Exception {
        OpenApiContract.check(port);
    }
}
