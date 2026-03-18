package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.sql.DataSource;
import java.io.IOException;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * Unit tests for {@link DbConnectionManager}.
 *
 * All tests use a subclass of {@link DbConnectionManager} that overrides
 * {@code buildDataSource()} to return a mock {@link HikariDataSource}, so no real
 * Oracle connections are attempted. The config loader is mocked to return controlled
 * {@link EnvironmentConfig} instances.
 */
class DbConnectionManagerTest {

    private EnvironmentConfigLoader mockConfigLoader;

    /** A subclass that intercepts pool construction and returns a mock HikariDataSource. */
    private static class TestableDbConnectionManager extends DbConnectionManager {

        private final HikariDataSource mockDataSource;

        TestableDbConnectionManager(EnvironmentConfigLoader configLoader, HikariDataSource mockDataSource) {
            super(configLoader);
            this.mockDataSource = mockDataSource;
        }

        @Override
        protected HikariDataSource buildDataSource(HikariConfig config) {
            // Propagate config properties onto the mock so tests can assert them.
            when(mockDataSource.getPoolName()).thenReturn(config.getPoolName());
            when(mockDataSource.getMaximumPoolSize()).thenReturn(config.getMaximumPoolSize());
            when(mockDataSource.isClosed()).thenReturn(false);
            return mockDataSource;
        }
    }

    @BeforeEach
    void setUp() {
        mockConfigLoader = mock(EnvironmentConfigLoader.class);
    }

    // -------------------------------------------------------------------------
    // getDataSource — caching behaviour
    // -------------------------------------------------------------------------

    @Test
    void getDataSourceReturnsSameInstanceOnSubsequentCallsForSameEnv() throws IOException {
        HikariDataSource mockPool = mock(HikariDataSource.class);
        when(mockPool.isClosed()).thenReturn(false);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);

        DataSource first = manager.getDataSource("INT");
        DataSource second = manager.getDataSource("INT");

        assertSame(first, second,
                "getDataSource must return the same HikariDataSource instance on repeated calls — "
                        + "pool must be cached, not recreated on every access");
        verify(mockConfigLoader, times(1)).loadFromClasspath("INT");
    }

    @Test
    void getDataSourceReturnsNullWhenDbUrlIsBlank() throws IOException {
        when(mockConfigLoader.loadFromClasspath("NO_DB")).thenReturn(configWithoutDb());

        DbConnectionManager manager = new TestableDbConnectionManager(
                mockConfigLoader, mock(HikariDataSource.class));

        DataSource result = manager.getDataSource("NO_DB");

        assertNull(result,
                "getDataSource must return null when environment config has no dbUrl — "
                        + "this signals 'DB unavailable' to callers without throwing");
    }

    @Test
    void getDataSourceRecreatesPoolAfterCachedPoolIsClosed() throws IOException {
        HikariDataSource firstMock = mock(HikariDataSource.class);
        HikariDataSource secondMock = mock(HikariDataSource.class);

        when(mockConfigLoader.loadFromClasspath("APP02")).thenReturn(configWithDb("APP02"));

        // Return firstMock on first buildDataSource call, then secondMock on second
        DbConnectionManager manager = new DbConnectionManager(mockConfigLoader) {
            private int callCount = 0;

            @Override
            protected HikariDataSource buildDataSource(HikariConfig config) {
                callCount++;
                HikariDataSource mock = (callCount == 1) ? firstMock : secondMock;
                when(mock.isClosed()).thenReturn(false);
                when(mock.getPoolName()).thenReturn(config.getPoolName());
                when(mock.getMaximumPoolSize()).thenReturn(config.getMaximumPoolSize());
                return mock;
            }
        };

        DataSource first = manager.getDataSource("APP02");
        assertSame(firstMock, first, "First call must return firstMock");

        // Simulate the pool being closed externally
        when(firstMock.isClosed()).thenReturn(true);

        DataSource second = manager.getDataSource("APP02");
        assertSame(secondMock, second,
                "getDataSource must replace a closed pool with a fresh one — "
                        + "a closed pool must never be returned to callers");
    }

    // -------------------------------------------------------------------------
    // Pool properties
    // -------------------------------------------------------------------------

    @Test
    void createdPoolHasCorrectPoolNameAndMaximumPoolSize() throws IOException {
        HikariDataSource mockPool = mock(HikariDataSource.class);
        when(mockPool.isClosed()).thenReturn(false);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);
        DataSource ds = manager.getDataSource("INT");

        assertNotNull(ds);
        HikariDataSource hikariDs = (HikariDataSource) ds;
        assertEquals("wms-INT", hikariDs.getPoolName(),
                "Pool name must follow the convention 'wms-<envName>' for observability");
        assertEquals(3, hikariDs.getMaximumPoolSize(),
                "maximumPoolSize must be 3 — pool is read-only and WMS DB has limited connections");
    }

    // -------------------------------------------------------------------------
    // closePool
    // -------------------------------------------------------------------------

    @Test
    void closePoolRemovesPoolFromCache() throws IOException {
        HikariDataSource mockPool = mock(HikariDataSource.class);
        when(mockPool.isClosed()).thenReturn(false);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);
        manager.getDataSource("INT"); // populate cache

        manager.closePool("INT");

        // After closing, the next getDataSource call must go back to the config loader
        // (cache is empty so loadFromClasspath is called again)
        manager.getDataSource("INT");

        verify(mockConfigLoader, times(2)).loadFromClasspath("INT");
    }

    @Test
    void closePoolClosesTheUnderlyingDataSource() throws IOException {
        HikariDataSource mockPool = mock(HikariDataSource.class);
        when(mockPool.isClosed()).thenReturn(false);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);
        manager.getDataSource("INT");

        manager.closePool("INT");

        verify(mockPool).close();
    }

    @Test
    void closePoolIsNoOpWhenNoPoolExistsForEnv() {
        DbConnectionManager manager = new TestableDbConnectionManager(
                mockConfigLoader, mock(HikariDataSource.class));

        // Must not throw when there is nothing cached for this name
        assertDoesNotThrow(() -> manager.closePool("NONEXISTENT"),
                "closePool must be a no-op when no pool is cached for the given env name");
    }

    // -------------------------------------------------------------------------
    // closeAll
    // -------------------------------------------------------------------------

    @Test
    void closeAllClosesAllCachedPoolsAndClearsCache() throws IOException {
        HikariDataSource poolInt = mock(HikariDataSource.class);
        HikariDataSource poolApp02 = mock(HikariDataSource.class);

        when(poolInt.isClosed()).thenReturn(false);
        when(poolApp02.isClosed()).thenReturn(false);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));
        when(mockConfigLoader.loadFromClasspath("APP02")).thenReturn(configWithDb("APP02"));

        DbConnectionManager manager = new DbConnectionManager(mockConfigLoader) {
            @Override
            protected HikariDataSource buildDataSource(HikariConfig config) {
                HikariDataSource pool = config.getPoolName().equals("wms-INT") ? poolInt : poolApp02;
                when(pool.isClosed()).thenReturn(false);
                when(pool.getPoolName()).thenReturn(config.getPoolName());
                when(pool.getMaximumPoolSize()).thenReturn(config.getMaximumPoolSize());
                return pool;
            }
        };

        manager.getDataSource("INT");
        manager.getDataSource("APP02");

        manager.closeAll();

        verify(poolInt).close();
        verify(poolApp02).close();

        // Cache must be empty — next access must call loadFromClasspath again
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));
        manager.getDataSource("INT");
        verify(mockConfigLoader, times(2)).loadFromClasspath("INT");
    }

    // -------------------------------------------------------------------------
    // testConnection
    // -------------------------------------------------------------------------

    @Test
    void testConnectionReturnsFalseWhenDbUrlIsBlank() throws IOException {
        when(mockConfigLoader.loadFromClasspath("NO_DB")).thenReturn(configWithoutDb());

        DbConnectionManager manager = new TestableDbConnectionManager(
                mockConfigLoader, mock(HikariDataSource.class));

        assertFalse(manager.testConnection("NO_DB"),
                "testConnection must return false — not throw — when no dbUrl is configured");
    }

    @Test
    void testConnectionReturnsTrueWhenProbeQuerySucceeds() throws Exception {
        HikariDataSource mockPool = mock(HikariDataSource.class);
        Connection mockConn = mock(Connection.class);
        Statement mockStmt = mock(Statement.class);
        ResultSet mockRs = mock(ResultSet.class);

        when(mockPool.isClosed()).thenReturn(false);
        when(mockPool.getConnection()).thenReturn(mockConn);
        when(mockConn.createStatement()).thenReturn(mockStmt);
        when(mockStmt.executeQuery("SELECT 1 FROM DUAL")).thenReturn(mockRs);
        when(mockRs.next()).thenReturn(true);
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);

        assertTrue(manager.testConnection("INT"),
                "testConnection must return true when SELECT 1 FROM DUAL returns a row");
    }

    @Test
    void testConnectionReturnsFalseOnSqlException() throws Exception {
        HikariDataSource mockPool = mock(HikariDataSource.class);

        when(mockPool.isClosed()).thenReturn(false);
        when(mockPool.getConnection()).thenThrow(new SQLException("Connection refused by Oracle"));
        when(mockConfigLoader.loadFromClasspath("INT")).thenReturn(configWithDb("INT"));

        DbConnectionManager manager = new TestableDbConnectionManager(mockConfigLoader, mockPool);

        assertFalse(manager.testConnection("INT"),
                "testConnection must return false — not throw — when a SQLException occurs");
    }

    // -------------------------------------------------------------------------
    // Test data builders
    // -------------------------------------------------------------------------

    private EnvironmentConfig configWithDb(String envName) {
        return new EnvironmentConfig(
                "jdbc:oracle:thin:@//wms-db:1521/" + envName.toLowerCase(),
                "wmsuser",
                Base64.getEncoder().encodeToString("wmspass".getBytes()),
                "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                "",
                "ssl://ems-host:7375",
                "emsuser",
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                "./certs/WMSESSNP.P12",
                "./certs/MacysRootCA.pem",
                Base64.getEncoder().encodeToString("sslpass".getBytes()),
                "6057"
        );
    }

    private EnvironmentConfig configWithoutDb() {
        return new EnvironmentConfig(
                "",     // blank dbUrl — signals DB not configured
                null,
                null,
                "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                "",
                "ssl://ems-host:7375",
                "emsuser",
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                "./certs/WMSESSNP.P12",
                "./certs/MacysRootCA.pem",
                Base64.getEncoder().encodeToString("sslpass".getBytes()),
                "6057"
        );
    }
}
