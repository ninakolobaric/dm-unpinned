package com.catmeetup.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Globalna CORS konfiguracija. React uses a same-origin /api proxy. The legacy file:// simulator
 * may use Bearer headers without credentials; cookie-authenticated cross-origin access is disabled.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.frontend.allowed-origins:http://localhost:5173,http://127.0.0.1:5173}")
    private String allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins((allowedOrigins + ",null").split(","))
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false);
    }
}
