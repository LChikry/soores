package com.soores.shared;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// The description at /v3/api-docs. The web app generates its TypeScript client from a copy of it (web/openapi.json,
// kept up to date by OpenApiSpecTests), so it must not change with the port or the machine it runs on.
@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI sooresOpenApi() {
        return new OpenAPI()
                .info(new Info().title("Soores API").version("v1"))
                .servers(List.of(new Server().url("/").description("Same origin: the web app proxies /api to this server")));
    }
}
