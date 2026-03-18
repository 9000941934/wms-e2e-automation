package com.macys.mst.orderintegration.config;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * Typed config POJO replacing the original Props class.
 * Mirrors the JSON structure of environment files (INT.json, APP02.json, etc.)
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record EnvironmentConfig(
        String dbUrl,
        String dbUser,
        String dbPass,
        String topicName,
        String queueName,
        String serverUrl,
        String emsUser,
        String emsPass,
        String sslIdentity,
        String sslTrustedCertificate,
        String sslPassword,
        String fillLocationNbr
) {
    public boolean usesTopic() {
        return topicName != null && !topicName.isEmpty();
    }

    public boolean usesQueue() {
        return queueName != null && !queueName.isEmpty();
    }
}
