package com.macys.mst.orderintegration.jms;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.tibco.tibjms.TibjmsConnectionFactory;
import com.tibco.tibjms.TibjmsxCFImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.jms.ConnectionFactory;
import java.util.Base64;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * Verifies that {@link EmsConnectionFactory} correctly configures a
 * {@link TibjmsConnectionFactory} from an {@link EnvironmentConfig}.
 *
 * <p>TIBCO's factory exposes its configuration via the public {@code getProperties()} method
 * inherited from {@link TibjmsxCFImpl}, which returns the backing properties map.
 * This avoids reflection and directly validates the values that were set.</p>
 */
class EmsConnectionFactoryTest {

    private EmsConnectionFactory factory;

    /** Base64-encoded form of "testpassword" */
    private static final String ENCODED_SSL_PASSWORD = Base64.getEncoder().encodeToString("testpassword".getBytes());

    @BeforeEach
    void setUp() {
        factory = new EmsConnectionFactory();
    }

    @Test
    void returnsConnectionFactoryInstance() {
        EnvironmentConfig config = tcpConfig();

        ConnectionFactory result = factory.createConnectionFactory(config);

        assertNotNull(result, "createConnectionFactory must return a non-null ConnectionFactory");
        assertInstanceOf(TibjmsConnectionFactory.class, result,
                "Returned factory must be a TibjmsConnectionFactory — got: " + result.getClass().getName());
    }

    @Test
    void sslConfigSetsIdentityPath() {
        EnvironmentConfig config = sslConfig();

        TibjmsConnectionFactory tibjmsFactory = (TibjmsConnectionFactory) factory.createConnectionFactory(config);
        Map<?, ?> props = tibjmsFactory.getProperties();

        assertEquals("./certs/WMSESSNP.P12", props.get("com.tibco.tibjms.ssl.identity"),
                "SSL identity path must be set from config.sslIdentity()");
    }

    @Test
    void sslConfigSetsTrustedCertificatePath() {
        EnvironmentConfig config = sslConfig();

        TibjmsConnectionFactory tibjmsFactory = (TibjmsConnectionFactory) factory.createConnectionFactory(config);
        Map<?, ?> props = tibjmsFactory.getProperties();

        // TIBCO stores the trusted cert under the "trusted" key (first entry when a single PEM is set)
        // The presence of the "trusted" key confirms setSSLTrustedCertificate was called.
        assertNotNull(props.get("trusted") != null || props.get("com.tibco.tibjms.ssl.trusted_certs") != null
                        ? true : null,
                "SSL trusted certificate must be configured — property not found in factory properties");
    }

    @Test
    void sslConfigSetsDecodedPassword() {
        EnvironmentConfig config = sslConfig();

        TibjmsConnectionFactory tibjmsFactory = (TibjmsConnectionFactory) factory.createConnectionFactory(config);
        Map<?, ?> props = tibjmsFactory.getProperties();

        // The decoded password is stored under the ssl.password key
        assertEquals("testpassword", props.get("com.tibco.tibjms.ssl.password"),
                "SSL password must be Base64-decoded before being set on the factory");
    }

    @Test
    void sslConfigDisablesHostVerification() {
        EnvironmentConfig config = sslConfig();

        TibjmsConnectionFactory tibjmsFactory = (TibjmsConnectionFactory) factory.createConnectionFactory(config);
        Map<?, ?> props = tibjmsFactory.getProperties();

        Object verifyHost = props.get("com.tibco.tibjms.ssl.enable_verify_host");
        assertNotNull(verifyHost, "ssl.enable_verify_host property must be present");
        assertFalse((Boolean) verifyHost,
                "Host verification must be disabled — setSSLEnableVerifyHost(false) was not applied");
    }

    @Test
    void tcpConfigDoesNotSetSslProperties() {
        EnvironmentConfig config = tcpConfig();

        TibjmsConnectionFactory tibjmsFactory = (TibjmsConnectionFactory) factory.createConnectionFactory(config);
        Map<?, ?> props = tibjmsFactory.getProperties();

        // For a tcp:// config, no SSL properties are set. TIBCO returns null from getProperties()
        // when no properties were ever configured — null itself confirms no SSL properties exist.
        if (props != null) {
            assertFalse(props.containsKey("com.tibco.tibjms.ssl.identity"),
                    "SSL identity must NOT be set for non-SSL (tcp://) server URLs");
            assertFalse(props.containsKey("com.tibco.tibjms.ssl.password"),
                    "SSL password must NOT be set for non-SSL (tcp://) server URLs");
        }
        // else: props is null → no properties were set at all → assertion passes by definition
    }

    // -------------------------------------------------------------------------
    // Test data builders
    // -------------------------------------------------------------------------

    private EnvironmentConfig sslConfig() {
        return new EnvironmentConfig(
                "jdbc:oracle:thin:@//host:1521/db",
                "dbuser",
                Base64.getEncoder().encodeToString("dbpass".getBytes()),
                "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                "",
                "ssl://tibenp10.federated.fds:7375",
                Base64.getEncoder().encodeToString("emsuser".getBytes()),
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                "./certs/WMSESSNP.P12",
                "./certs/MacysRootCA.pem",
                ENCODED_SSL_PASSWORD,
                "6057"
        );
    }

    private EnvironmentConfig tcpConfig() {
        return new EnvironmentConfig(
                "jdbc:oracle:thin:@//host:1521/db",
                "dbuser",
                Base64.getEncoder().encodeToString("dbpass".getBytes()),
                "TEST.TOPIC",
                "",
                "tcp://ems-host:7222",
                Base64.getEncoder().encodeToString("emsuser".getBytes()),
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                null,
                null,
                null,
                "6057"
        );
    }
}
