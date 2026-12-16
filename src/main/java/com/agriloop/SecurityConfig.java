
package com.agriloop;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.agriloop.security.JwtAuthenticationFilter;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
                List.of("http://localhost:5173", "http://localhost:3000"));

        configuration.setAllowedMethods(
                List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));

        configuration.setAllowedHeaders(
                List.of("Authorization", "Content-Type"));

        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)
            throws Exception {

        http
            .csrf(AbstractHttpConfigurer::disable)

            .cors(cors -> cors.configurationSource(corsConfigurationSource()))

            .sessionManagement(session ->
                session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
            )

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(
                        "/api/users/register",
                        "/api/users/login").permitAll()

                .requestMatchers("/api/users/**").authenticated()

                .requestMatchers(HttpMethod.GET, "/api/residues/farmer/**")
                    .hasRole("FARMER")

                .requestMatchers(HttpMethod.GET, "/api/residues/**")
                    .hasAnyRole("FARMER", "INDUSTRY", "COLLECTOR")

                .requestMatchers(HttpMethod.POST, "/api/residues")
                    .hasRole("FARMER")

                .requestMatchers(HttpMethod.DELETE, "/api/residues/**")
                    .hasRole("FARMER")

                .requestMatchers(HttpMethod.POST, "/api/requests")
                    .hasRole("INDUSTRY")

                .requestMatchers(HttpMethod.GET, "/api/requests/farmer/**")
                    .hasRole("FARMER")

                .requestMatchers(HttpMethod.GET, "/api/requests/industry/**")
                    .hasRole("INDUSTRY")

                .requestMatchers(HttpMethod.GET, "/api/requests/**")
                    .hasAnyRole("FARMER", "INDUSTRY")

                .requestMatchers(
                        "/api/requests/*/accept",
                        "/api/requests/*/reject")
                    .hasRole("FARMER")

                .requestMatchers("/api/transport/**")
                    .hasAnyRole("COLLECTOR", "INDUSTRY")

                .requestMatchers(HttpMethod.GET, "/api/payments/config")
                    .hasAnyRole("FARMER", "INDUSTRY", "COLLECTOR")

                .requestMatchers(HttpMethod.GET, "/api/payments/request/**")
                    .hasAnyRole("FARMER", "INDUSTRY", "COLLECTOR")

                .requestMatchers("/api/payments/payouts/farmer/**")
                    .hasRole("FARMER")

                .requestMatchers("/api/payments/payouts/collector/**")
                    .hasRole("COLLECTOR")

                .requestMatchers(
                        "/api/payments/industry/**",
                        "/api/payments/orders",
                        "/api/payments/verify",
                        "/api/payments/demo/complete",
                        "/api/payments/failure")
                    .hasRole("INDUSTRY")

                .anyRequest().authenticated()
            )

            .addFilterBefore(
                jwtAuthenticationFilter,
                UsernamePasswordAuthenticationFilter.class
            )

            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable);

        return http.build();
    }
}
