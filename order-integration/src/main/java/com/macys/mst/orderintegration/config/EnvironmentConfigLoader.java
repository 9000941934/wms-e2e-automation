package com.macys.mst.orderintegration.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Component
public class EnvironmentConfigLoader {

    private final ObjectMapper objectMapper;

    public EnvironmentConfigLoader(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public EnvironmentConfig load(Path jsonPath) throws IOException {
        try (InputStream is = Files.newInputStream(jsonPath)) {
            return objectMapper.readValue(is, EnvironmentConfig.class);
        }
    }

    public EnvironmentConfig loadFromClasspath(String envName) throws IOException {
        String resourcePath = "classpath:environments/" + envName + ".json";
        Resource resource = new PathMatchingResourcePatternResolver().getResource(resourcePath);
        try (InputStream is = resource.getInputStream()) {
            return objectMapper.readValue(is, EnvironmentConfig.class);
        }
    }

    public List<String> listAvailableEnvironments() throws IOException {
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        Resource[] resources = resolver.getResources("classpath:environments/*.json");
        List<String> envNames = new ArrayList<>();
        for (Resource resource : resources) {
            String filename = resource.getFilename();
            if (filename != null && filename.endsWith(".json")) {
                envNames.add(filename.substring(0, filename.length() - 5));
            }
        }
        envNames.sort(String::compareToIgnoreCase);
        return envNames;
    }

    public static String decodeBase64(String encoded) {
        if (encoded == null || encoded.isEmpty()) {
            return "";
        }
        return new String(Base64.getDecoder().decode(encoded));
    }
}
