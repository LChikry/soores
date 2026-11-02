package com.soores.resources.internal.metadata;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// FR-SYS-01: tries the host's API first, then oEmbed, then Open Graph. Spring sorts the list by each fetcher's @Order.
@Component
public class MetadataFetchers {

    private final List<MetadataFetcher> fetchers;

    public MetadataFetchers(List<MetadataFetcher> fetchers) {
        this.fetchers = fetchers;
    }

    public Metadata fetch(URI url) {
        requirePublicAddress(url); // SSRF protection: here, so no fetcher can skip it
        for (MetadataFetcher fetcher : fetchers) {
            if (fetcher.supports(url)) {
                Optional<Metadata> metadata = fetcher.fetch(url);
                if (metadata.isPresent()) {
                    return metadata.get();
                }
            }
        }
        return Metadata.unreachable();
    }

    // SSRF: users submit URLs that OUR server opens. Refuse any address inside our own network.
    private static void requirePublicAddress(URI url) {
        try {
            for (InetAddress address : InetAddress.getAllByName(url.getHost())) {
                boolean ipv6Private = address instanceof Inet6Address && (address.getAddress()[0] & 0xfe) == 0xfc;
                if (address.isLoopbackAddress() || address.isSiteLocalAddress() || address.isLinkLocalAddress()
                        || address.isAnyLocalAddress() || ipv6Private) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This link points to a private address");
                }
            }
        } catch (UnknownHostException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This website could not be found");
        }
        // Release 1 limit: OpenGraphFetcher follows redirects without re-checking each hop.
    }
}
