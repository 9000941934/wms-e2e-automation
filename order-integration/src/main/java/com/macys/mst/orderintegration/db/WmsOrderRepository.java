package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.domain.WmsInventoryItem;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.logging.Logger;

/**
 * Read-only JDBC repository for querying WMS Oracle to check order existence.
 *
 * This is a plain Java class — NOT a Spring component. It is instantiated manually
 * via the {@link #fromDataSource(DataSource)} static factory when a DataSource is
 * available, or passed as null by callers when the WMS DB is unreachable (e.g., local dev).
 *
 * Each query borrows a connection from the provided {@link DataSource} via try-with-resources
 * and returns it to the pool on completion — the repository does not own connection lifecycle.
 *
 * Mirrors the original ao.jar DB class deduplication logic:
 *   SELECT 1 FROM orders WHERE tc_order_id = '<prefix><orderId>'
 */
public class WmsOrderRepository {

    private static final Logger log = Logger.getLogger(WmsOrderRepository.class.getName());

    private final DataSource dataSource;

    public WmsOrderRepository(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /**
     * Returns a new WmsOrderRepository backed by the given DataSource, or null if the
     * DataSource is null. Null signals "DB unavailable" to callers (e.g., local dev fallback).
     *
     * @param ds a live HikariCP DataSource, or null
     * @return a ready WmsOrderRepository, or null if ds is null
     */
    public static WmsOrderRepository fromDataSource(DataSource ds) {
        if (ds == null) {
            return null;
        }
        return new WmsOrderRepository(ds);
    }

    /**
     * Checks whether an order with the given prefix+ID combination already exists in WMS.
     *
     * @param orderPrefix the shipment prefix (F, FH, FD, FO)
     * @param orderId     the numeric order ID as a string
     * @return true if the order is already present in WMS Oracle
     */
    public boolean isOrderPresent(String orderPrefix, String orderId) {
        String query = "SELECT 1 FROM orders WHERE tc_order_id = ?";
        String tcOrderId = orderPrefix + orderId;

        try (Connection conn = dataSource.getConnection();
             PreparedStatement ps = conn.prepareStatement(query)) {
            ps.setString(1, tcOrderId);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        } catch (SQLException e) {
            throw new RuntimeException(
                    "WMS order presence check failed for tc_order_id='" + tcOrderId + "': " + e.getMessage(), e);
        }
    }

    /**
     * Queries WMS inventory for items that are allocatable within the given product line.
     *
     * @param prodLine   the product line code (e.g. "HFG", "JEWELRY")
     * @param maxResults maximum number of rows to return
     * @return list of inventory items with on-hand quantity > 0
     */
    public List<WmsInventoryItem> findAllocatableItems(String prodLine, int maxResults) {
        String sql = """
                SELECT inv.item_id, cbo.ITEM_NAME, inv.ON_HAND_QTY
                FROM wm_inventory inv
                JOIN item_wms wms ON inv.item_id = wms.item_id
                JOIN item_cbo cbo ON inv.item_id = cbo.item_id
                WHERE CAST(inv.ON_HAND_QTY AS NUMBER) > 0
                  AND inv.ALLOCATABLE = 'Y'
                  AND inv.LOCN_CLASS = 'A'
                  AND wms.PROD_LINE = ?
                  AND ROWNUM <= ?
                """;

        List<WmsInventoryItem> items = new ArrayList<>();
        try (Connection conn = dataSource.getConnection();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, prodLine);
            ps.setInt(2, maxResults);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    items.add(new WmsInventoryItem(
                            rs.getString("item_id"),
                            rs.getString("ITEM_NAME"),
                            rs.getInt("ON_HAND_QTY")));
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException(
                    "Failed to query allocatable items for prodLine='" + prodLine + "': " + e.getMessage(), e);
        }
        return items;
    }
}
