package com.soores.shared;

import io.microhooks.source.EventProducer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// Microhooks' producer for events published by hand: custom events (scores, moderation commands) and streams fed
// from in-service events (contents). Entity streams (@Source) need nothing: Microhooks publishes them itself.
@Configuration
class MicrohooksConfig {

    @Bean
    EventProducer microhooks() throws Exception {
        return new EventProducer();
    }
}
