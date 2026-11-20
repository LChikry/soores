package com.soores.resources.internal.metadata;

import java.net.URI;
import java.util.Optional;

// One way of getting a link's metadata. A new host is one new class, nothing else changes (NFR-EXT-01).
public interface MetadataFetcher {

    boolean supports(URI url);

    // Empty = this fetcher couldn't do it, try the next one. A failing host must not fail the request (NFR-INT-04).
    Optional<Metadata> fetch(URI url);
}
