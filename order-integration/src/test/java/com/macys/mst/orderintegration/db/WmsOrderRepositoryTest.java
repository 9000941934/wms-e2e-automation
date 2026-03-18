package com.macys.mst.orderintegration.db;

import com.macys.mst.orderintegration.domain.WmsInventoryItem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class WmsOrderRepositoryTest {

    private DataSource mockDataSource;
    private Connection mockConn;
    private PreparedStatement mockPs;
    private ResultSet mockRs;
    private WmsOrderRepository repo;

    @BeforeEach
    void setUp() throws SQLException {
        mockDataSource = mock(DataSource.class);
        mockConn = mock(Connection.class);
        mockPs = mock(PreparedStatement.class);
        mockRs = mock(ResultSet.class);
        when(mockDataSource.getConnection()).thenReturn(mockConn);
        when(mockConn.prepareStatement(anyString())).thenReturn(mockPs);
        when(mockPs.executeQuery()).thenReturn(mockRs);
        repo = new WmsOrderRepository(mockDataSource);
    }

    @Test
    void findAllocatableItemsMapsColumnsCorrectly() throws SQLException {
        when(mockRs.next()).thenReturn(true, false);
        when(mockRs.getString("item_id")).thenReturn("ITEM001");
        when(mockRs.getString("ITEM_NAME")).thenReturn("194145406640");
        when(mockRs.getInt("ON_HAND_QTY")).thenReturn(25);

        List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 100);

        assertEquals(1, items.size());
        WmsInventoryItem item = items.get(0);
        assertEquals("ITEM001", item.itemId());
        assertEquals("194145406640", item.upc());
        assertEquals(25, item.onHandQty());
    }

    @Test
    void findAllocatableItemsReturnsEmptyListWhenNoResults() throws SQLException {
        when(mockRs.next()).thenReturn(false);

        List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 100);

        assertTrue(items.isEmpty());
    }

    @Test
    void findAllocatableItemsBindsProdLineParam() throws SQLException {
        when(mockRs.next()).thenReturn(false);

        repo.findAllocatableItems("JEWELRY", 50);

        verify(mockPs).setString(1, "JEWELRY");
        verify(mockPs).setInt(2, 50);
    }

    @Test
    void findAllocatableItemsReturnsMultipleItems() throws SQLException {
        when(mockRs.next()).thenReturn(true, true, false);
        when(mockRs.getString("item_id")).thenReturn("ITEM001", "ITEM002");
        when(mockRs.getString("ITEM_NAME")).thenReturn("UPC001", "UPC002");
        when(mockRs.getInt("ON_HAND_QTY")).thenReturn(10, 20);

        List<WmsInventoryItem> items = repo.findAllocatableItems("HFG", 100);

        assertEquals(2, items.size());
        assertEquals("ITEM001", items.get(0).itemId());
        assertEquals("ITEM002", items.get(1).itemId());
    }

    @Test
    void isOrderPresentReturnsTrueWhenOrderExists() throws SQLException {
        when(mockRs.next()).thenReturn(true);

        assertTrue(repo.isOrderPresent("F", "100000001"));
        verify(mockPs).setString(1, "F100000001");
    }

    @Test
    void isOrderPresentReturnsFalseWhenOrderNotFound() throws SQLException {
        when(mockRs.next()).thenReturn(false);

        assertFalse(repo.isOrderPresent("F", "999999999"));
    }

    @Test
    void fromDataSourceReturnsNullWhenDataSourceIsNull() {
        assertNull(WmsOrderRepository.fromDataSource(null));
    }

    @Test
    void fromDataSourceReturnsRepoWhenDataSourceIsProvided() {
        assertNotNull(WmsOrderRepository.fromDataSource(mockDataSource));
    }
}
