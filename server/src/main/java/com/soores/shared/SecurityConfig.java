package com.soores.shared;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

// Which endpoints need a signed-in user or a role (release_2.md contract), and how the API answers when they're missing (NFR-SEC-01).
@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll() // or a public 404 would turn into a 401
                        .requestMatchers(HttpMethod.POST, "/api/v1/users", "/api/v1/sessions").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/v1/users/me").permitAll() // 204 for a visitor (UserController)
                        .requestMatchers("/api/v1/moderation/**").hasAnyRole("MODERATOR", "ADMINISTRATOR")
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMINISTRATOR")
                        .requestMatchers(HttpMethod.POST, "/api/v1/subjects").hasRole("ADMINISTRATOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/subjects/*").hasRole("ADMINISTRATOR")
                        // Public reads (release_2.md contract). They still read the session when there is one.
                        .requestMatchers(HttpMethod.GET, "/api/v1/resources", "/api/v1/resources/*",
                                "/api/v1/resources/*/used-in", "/api/v1/contents", "/api/v1/subjects",
                                "/api/v1/subjects/*", "/api/v1/users/*", "/api/v1/profiles/*", "/api/v1/hosts",
                                "/api/v1/providers", "/api/v1/guides/*", "/api/v1/guides/*/used-in", "/api/v1/paths/*",
                                "/api/v1/votes/*/*", "/api/v1/comments", "/api/v1/resource-types",
                                "/api/v1/languages").permitAll()
                        .requestMatchers("/actuator/health/**", "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        .anyRequest().authenticated()) // anything new is protected until we say otherwise
                // Sessions live in a cookie the browser sends by itself, so other sites must be stopped from
                // triggering requests. The browser reads the XSRF-TOKEN cookie and echoes it in an X-XSRF-TOKEN header.
                .csrf(csrf -> csrf.spa())
                .cors(Customizer.withDefaults())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, e) ->
                                writeProblem(response, HttpStatus.UNAUTHORIZED, "Sign in first"))
                        .accessDeniedHandler((request, response, e) ->
                                writeProblem(response, HttpStatus.FORBIDDEN, "Not allowed, or the CSRF token is missing")))
                // We answer 401 instead of redirecting, so remembering the request would only create empty sessions.
                .requestCache(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable) // DELETE /api/v1/sessions/current is the only way out
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder(); // BCrypt, and can move to a newer algorithm later
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService users, PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(users);
        provider.setPasswordEncoder(passwordEncoder);
        // By default a locked (banned) account is refused before its password is checked, which would tell anyone
        // that an email is banned. Check it after the password instead: only the real owner learns about the ban.
        provider.setPreAuthenticationChecks(user -> { });
        provider.setPostAuthenticationChecks(user -> {
            if (!user.isAccountNonLocked()) {
                throw new LockedException("This account is banned");
            }
        });
        return new ProviderManager(provider);
    }

    // For local development, where Next.js runs on another port. In deployment everything shares one address.
    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${soores.cors.allowed-origins}") List<String> origins) {
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(origins);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN"));
        cors.setAllowCredentials(true); // lets the browser send the session cookie
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }

    // Security filters run before Spring MVC, so ErrorHandler can't answer for them. Same JSON format by hand.
    private static void writeProblem(HttpServletResponse response, HttpStatus status, String detail) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.getWriter().write("{\"title\":\"%s\",\"status\":%d,\"detail\":\"%s\"}"
                .formatted(status.getReasonPhrase(), status.value(), detail));
    }
}
