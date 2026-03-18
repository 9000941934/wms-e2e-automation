package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.domain.WmsInventoryItem;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Integration test proving that all Oracle SQL in {@link WmsOrderRepository}
 * works correctly against H2 in Oracle compatibility mode.
 *
 * Uses the same schema and seed data that {@code LocalDbInitializer} runs
 * at application startup on the {@code local} profile.
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class WmsOrderRepositoryH2IntegrationTest {

    private static final String H2_URL = "jdbc:h2:mem:wms_test;MODE=Oracle;DB_CLOSE_DELAY=-1";

    private HikariDataSource dataSource;
    private WmsOrderRepository repo;

    @BeforeAll
    void setUpDatabase() throws SQLException {
        HikariConfig writeConfig = new HikariConfig();
        writeConfig.setJdbcUrl(H2_URL);
        writeConfig.setUsername("sa");
        writeConfig.setPassword("");
        writeConfig.setMaximumPoolSize(3);
        writeConfig.setReadOnly(false);
        writeConfig.setPoolName("wms-h2-test-init");

        try (HikariDataSource initDs = new HikariDataSource(writeConfig);
             Connection conn = initDs.getConnection()) {
            ScriptUtils.executeSqlScript(conn, new ClassPathResource("local/schema-local.sql"));
            ScriptUtils.executeSqlScript(conn, new ClassPathResource("local/data-local.sql"));
        }

        // Read-only pool mirrors production DbConnectionManager behavior
        HikariConfig readOnlyConfig = new HikariConfig();
        readOnlyConfig.setJdbcUrl(H2_URL);
        readOnlyConfig.setUsername("sa");
        readOnlyConfig.setPassword("");
        readOnlyConfig.setMaximumPoolSize(3);
        readOnlyConfig.setReadOnly(true);
        readOnlyConfig.setPoolName("wms-h2-test-ro");
        dataSource = new HikariDataSource(readOnlyConfig);
        repo = new WmsOrderRepository(dataSource);
    }

    @AfterAll
    void tearDown() {
        if (dataSource != null && !dataSource.isClosed()) {
            dataSource.close();
        }
    }

    // -- isOrderPresent -------------------------------------------------------

    @Test
    void isOrderPresentReturnsTrueForSeededCoOrder() {
        assertTrue(repo.isOrderPresent("F", "100000001"));
    }

    @Test
    void isOrderPresentReturnsTrueForSeededHafOrder() {
        assertTrue(repo.isOrderPresent("FH", "10000001"));
    }

    @Test
    void isOrderPresentReturnsTrueForSeededCdpOrder() {
        assertTrue(repo.isOrderPresent("FD", "10000001"));
    }

    @Test
    void isOrderPresentReturnsFalseForNonExistentOrder() {
        assertFalse(repo.isOrderPresent("F", "999999999"));
    }

    // -- findAllocatableItems: HFG --------------------------------------------

    @Test
    void findAllocatableItemsReturnsExactlySixItemsForHfg() {
        List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 100);
        assertEquals(6, items.size());
    }

    @Test
    void findAllocatableItemsHfgItemsHaveCorrectUpcs() {
        Set<String> upcs = repo.findAllocatableItems("HFG", 100).stream()
                .map(WmsInventoryItem::upc)
                .collect(Collectors.toSet());
        assertEquals(Set.of(
                "1941454066401", "1941454066402", "1941454066403",
                "1941454066404", "1941454066405", "1941454066406"), upcs);
    }

    // -- findAllocatableItems: JEWELRY ----------------------------------------

    @Test
    void findAllocatableItemsReturnsExactlyThreeItemsForJewelry() {
        List<WmsInventoryItem> items = repo.findAllocatableItems("JEWELRY", 100);
        assertEquals(3, items.size());
    }

    @Test
    void findAllocatableItemsJewelryItemsHaveCorrectUpcs() {
        Set<String> upcs = repo.findAllocatableItems("JEWELRY", 100).stream()
                .map(WmsInventoryItem::upc)
                .collect(Collectors.toSet());
        assertEquals(Set.of("8901234567890", "8901234567891", "8901234567892"), upcs);
    }

    // -- findAllocatableItems: edge cases -------------------------------------

    @Test
    void findAllocatableItemsReturnsEmptyForUnknownProdLine() {
        assertTrue(repo.findAllocatableItems("NONEXISTENT", 100).isEmpty());
    }

    @Test
    void findAllocatableItemsRespectsMaxResultsLimit() {
        List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 2);
        assertEquals(2, items.size());
    }

    @Test
    void findAllocatableItemsPopulatesAllFields() {
        for (WmsInventoryItem item : repo.findAllocatableItems("HFG", 100)) {
            assertNotNull(item.itemId(), "itemId should not be null");
            assertNotNull(item.upc(), "upc should not be null");
            assertTrue(item.onHandQty() > 0, "onHandQty should be positive");
        }
    }
}
