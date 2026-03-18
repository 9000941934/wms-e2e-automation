package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.context.annotation.Profile;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.logging.Logger;

/**
 * Initializes the H2 in-memory database for local development before any
 * repository bean attempts a query.
 *
 * <p>This component is active exclusively on the {@code local} Spring profile.
 * It is never instantiated in production (Oracle) environments.
 *
 * <p>Why not Spring Boot {@code spring.sql.init}?
 * {@link DbConnectionManager} builds its own HikariCP pool directly from
 * {@link EnvironmentConfig} — it does not use {@code spring.datasource.*}.
 * Spring Boot's SQL init hooks only fire against the auto-configured DataSource,
 * which this application explicitly excludes. A custom {@link InitializingBean}
 * is therefore required.
 *
 * <p>Execution order:
 * {@link Ordered#HIGHEST_PRECEDENCE} guarantees this bean's {@code afterPropertiesSet}
 * runs before any other bean in the context. Because {@link DbConnectionManager} creates
 * its pool lazily (on the first {@code getDataSource} call), the H2 schema and seed data
 * are always in place before any query executes.
 *
 * <p>Connection strategy:
 * A raw {@link DriverManager} connection is opened directly to the H2 URL read from
 * {@code LOCAL.json}. This avoids a chicken-and-egg dependency on the HikariCP pool
 * that {@link DbConnectionManager} would create. Because the H2 URL uses
 * {@code DB_CLOSE_DELAY=-1}, the in-memory database persists for the lifetime of the
 * JVM process — all subsequent connections from the pool connect to the same instance.
 */
@Component
@Profile("local")
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LocalDbInitializer implements InitializingBean {

    private static final Logger log = Logger.getLogger(LocalDbInitializer.class.getName());

    /**
     * The environment name that maps to {@code classpath:environments/LOCAL.json}.
     * This is the H2 in-memory environment used for local development.
     */
    private static final String LOCAL_ENV_NAME = "LOCAL";

    private static final String SCHEMA_SCRIPT = "local/schema-local.sql";
    private static final String DATA_SCRIPT    = "local/data-local.sql";

    private final EnvironmentConfigLoader configLoader;

    public LocalDbInitializer(EnvironmentConfigLoader configLoader) {
        this.configLoader = configLoader;
    }

    /**
     * Runs schema creation and seed data insertion against the H2 in-memory database.
     *
     * <p>Called by Spring immediately after this bean's dependencies are injected,
     * ahead of all other beans due to {@link Ordered#HIGHEST_PRECEDENCE}.
     *
     * @throws LocalDbInitializationException if the config cannot be loaded or the
     *                                        scripts fail to execute
     */
    @Override
    public void afterPropertiesSet() {
        log.info("LocalDbInitializer: initializing H2 local database for profile 'local'");

        EnvironmentConfig config = loadLocalConfig();
        String jdbcUrl = config.dbUrl();
        String user    = config.dbUser();
        // dbPass in LOCAL.json is empty string — not Base64-encoded — because H2 'sa'
        // has no password. We use the raw value directly; no Base64 decoding needed here.
        String password = config.dbPass() != null ? config.dbPass() : "";

        try (Connection conn = DriverManager.getConnection(jdbcUrl, user, password)) {
            executeScript(conn, SCHEMA_SCRIPT);
            log.info("LocalDbInitializer: schema-local.sql executed successfully");

            executeScript(conn, DATA_SCRIPT);
            log.info("LocalDbInitializer: data-local.sql executed successfully");

        } catch (SQLException e) {
            throw new LocalDbInitializationException(
                    "LocalDbInitializer: failed to open JDBC connection to H2 at '" + jdbcUrl + "': " + e.getMessage(), e);
        }

        log.info("LocalDbInitializer: H2 database ready — tables created and seed data loaded");
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    private EnvironmentConfig loadLocalConfig() {
        try {
            return configLoader.loadFromClasspath(LOCAL_ENV_NAME);
        } catch (IOException e) {
            throw new LocalDbInitializationException(
                    "LocalDbInitializer: could not load environment config '" + LOCAL_ENV_NAME
                    + ".json' from classpath:environments/ — " + e.getMessage(), e);
        }
    }

    private void executeScript(Connection conn, String classpathLocation) {
        ClassPathResource script = new ClassPathResource(classpathLocation);
        if (!script.exists()) {
            throw new LocalDbInitializationException(
                    "LocalDbInitializer: SQL script not found on classpath: '" + classpathLocation + "'");
        }
        try {
            ScriptUtils.executeSqlScript(conn, script);
        } catch (Exception e) {
            throw new LocalDbInitializationException(
                    "LocalDbInitializer: failed executing SQL script '" + classpathLocation + "': " + e.getMessage(), e);
        }
    }

    // -------------------------------------------------------------------------
    // Exception type
    // -------------------------------------------------------------------------

    /**
     * Thrown when H2 local DB initialization fails. Declared as an unchecked exception
     * so it propagates as a fatal startup failure without requiring callers to handle it.
     */
    public static final class LocalDbInitializationException extends RuntimeException {

        public LocalDbInitializationException(String message) {
            super(message);
        }

        public LocalDbInitializationException(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
