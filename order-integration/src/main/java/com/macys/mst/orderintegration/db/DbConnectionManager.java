package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.io.IOException;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Logger;

/**
 * Manages a cache of HikariCP connection pools, one per environment name.
 *
 * Pools are created on first access and reused on subsequent calls for the same
 * environment. A pool that has been closed externally is detected and replaced
 * transparently so callers never need to manage pool lifecycle directly.
 *
 * This bean is read-only by policy: every created pool has {@code readOnly = true}
 * and a deliberately small maximum pool size (3) to match WMS DB resource limits.
 */
@Component
public class DbConnectionManager {

    private static final Logger log = Logger.getLogger(DbConnectionManager.class.getName());

    private static final int MAX_POOL_SIZE = 3;
    private static final int MIN_IDLE = 1;
    private static final long CONNECTION_TIMEOUT_MS = 5_000;

    private final EnvironmentConfigLoader configLoader;
    private final ConcurrentHashMap<String, HikariDataSource> poolCache = new ConcurrentHashMap<>();

    public DbConnectionManager(EnvironmentConfigLoader configLoader) {
        this.configLoader = configLoader;
    }

    /**
     * Returns a live HikariCP {@link DataSource} for the given environment name.
     *
     * A new pool is created if none exists for the name, or if the cached pool has been
     * closed. Returns {@code null} — without throwing — when the environment config has
     * no {@code dbUrl}, so callers can treat null as a "DB unavailable" signal.
     *
     * @param envName environment config name (e.g. "INT", "APP02") — must match a file
     *                at {@code classpath:environments/<envName>.json}
     * @return a ready DataSource, or null if dbUrl is absent in the config
     */
    public DataSource getDataSource(String envName) {
        // Evict a stale (closed) pool before attempting computeIfAbsent so the lambda
        // sees a clean slot and creates a fresh pool unconditionally.
        poolCache.computeIfPresent(envName, (name, existing) -> existing.isClosed() ? null : existing);

        return poolCache.computeIfAbsent(envName, this::createPool);
    }

    /**
     * Tests reachability of the given environment's Oracle DB by executing
     * {@code SELECT 1 FROM DUAL} against its connection pool.
     *
     * Returns {@code false} — without throwing — on any failure so callers can
     * use this as a non-fatal health probe.
     *
     * @param envName environment name passed to {@link #getDataSource(String)}
     * @return true if a connection was obtained and the probe query succeeded
     */
    public boolean testConnection(String envName) {
        DataSource ds = getDataSource(envName);
        if (ds == null) {
            log.warning("DbConnectionManager: cannot test connection for '" + envName
                    + "' — no dbUrl configured");
            return false;
        }

        try (Connection conn = ds.getConnection();
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT 1 FROM DUAL")) {
            return rs.next();
        } catch (SQLException e) {
            log.warning("DbConnectionManager: connection test failed for '" + envName
                    + "': " + e.getMessage());
            return false;
        }
    }

    /**
     * Closes the pool for the given environment and removes it from the cache.
     * No-op if no pool exists for that name.
     *
     * @param envName environment name whose pool should be closed
     */
    public void closePool(String envName) {
        HikariDataSource pool = poolCache.remove(envName);
        if (pool != null && !pool.isClosed()) {
            pool.close();
            log.info("DbConnectionManager: closed pool for environment '" + envName + "'");
        }
    }

    /**
     * Closes all cached pools and clears the cache.
     * Called automatically by Spring on application shutdown via {@link PreDestroy}.
     */
    @PreDestroy
    public void closeAll() {
        poolCache.forEach((envName, pool) -> {
            if (!pool.isClosed()) {
                pool.close();
                log.info("DbConnectionManager: shutdown — closed pool for environment '" + envName + "'");
            }
        });
        poolCache.clear();
    }

    // -------------------------------------------------------------------------
    // Private helpers
    // -------------------------------------------------------------------------

    /**
     * Creates a new HikariDataSource for the given environment name.
     *
     * Returns {@code null} when dbUrl is absent so that {@link ConcurrentHashMap#computeIfAbsent}
     * treats the slot as empty and does not cache a null-backed entry.
     */
    private HikariDataSource createPool(String envName) {
        EnvironmentConfig config;
        try {
            config = configLoader.loadFromClasspath(envName);
        } catch (IOException e) {
            throw new RuntimeException(
                    "DbConnectionManager: failed to load environment config for '" + envName + "': " + e.getMessage(), e);
        }

        if (config.dbUrl() == null || config.dbUrl().isBlank()) {
            log.warning("DbConnectionManager: no dbUrl configured for environment '" + envName
                    + "' — skipping pool creation");
            // Returning null prevents computeIfAbsent from inserting a null value,
            // and causes getDataSource() to return null as documented.
            return null;
        }

        HikariConfig hikariConfig = new HikariConfig();
        hikariConfig.setJdbcUrl(config.dbUrl());
        hikariConfig.setUsername(config.dbUser());
        hikariConfig.setPassword(EnvironmentConfigLoader.decodeBase64(config.dbPass()));
        hikariConfig.setMaximumPoolSize(MAX_POOL_SIZE);
        hikariConfig.setMinimumIdle(MIN_IDLE);
        hikariConfig.setConnectionTimeout(CONNECTION_TIMEOUT_MS);
        hikariConfig.setReadOnly(true);
        hikariConfig.setPoolName("wms-" + envName);

        HikariDataSource ds = buildDataSource(hikariConfig);
        log.info("DbConnectionManager: created pool 'wms-" + envName + "' for " + config.dbUrl());
        return ds;
    }

    /**
     * Constructs a {@link HikariDataSource} from the given config.
     *
     * Extracted as a protected factory method so that unit tests can override this
     * to supply a mock or a pre-configured stub without triggering real Oracle connections.
     * Production code always uses the default implementation here.
     */
    protected HikariDataSource buildDataSource(HikariConfig config) {
        return new HikariDataSource(config);
    }
}
