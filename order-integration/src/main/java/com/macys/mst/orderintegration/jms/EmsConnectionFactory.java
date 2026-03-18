package com.macys.mst.orderintegration.jms;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.tibco.tibjms.TibjmsConnectionFactory;
import org.springframework.stereotype.Component;

import javax.jms.ConnectionFactory;

/**
 * Builds a TIBCO EMS {@link ConnectionFactory} from an {@link EnvironmentConfig}.
 *
 * <p>For SSL server URLs (those starting with {@code ssl://}), all SSL parameters
 * are set to match the original {@code ao.jar} behaviour: identity, trusted cert,
 * and decoded password. Host verification is always disabled, matching the original
 * tool.</p>
 */
@Component
public class EmsConnectionFactory {

    /**
     * Creates a configured {@link ConnectionFactory} for the given environment.
     *
     * <p>SSL parameters are only applied when {@code config.serverUrl()} starts
     * with {@code ssl://}. Plain {@code tcp://} connections receive a factory
     * with only the server URL configured.</p>
     *
     * @param config the parsed environment configuration
     * @return a ready-to-use JMS {@link ConnectionFactory}
     */
    public ConnectionFactory createConnectionFactory(EnvironmentConfig config) {
        TibjmsConnectionFactory factory = new TibjmsConnectionFactory(config.serverUrl());

        if (config.serverUrl() != null && config.serverUrl().startsWith("ssl://")) {
            factory.setSSLIdentity(config.sslIdentity());
            factory.setSSLPassword(EnvironmentConfigLoader.decodeBase64(config.sslPassword()));
            factory.setSSLTrustedCertificate(config.sslTrustedCertificate());
            factory.setSSLEnableVerifyHost(false);
            // GAP-EMS-1: suppress verbose SSL tracing (matches original ao.jar setSSLTrace(false))
            factory.setSSLTrace(false);
        }

        return factory;
    }
}
