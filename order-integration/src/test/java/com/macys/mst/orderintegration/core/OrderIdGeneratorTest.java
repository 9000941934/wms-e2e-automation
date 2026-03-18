package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.db.WmsOrderRepository;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Unit tests for {@link OrderIdGenerator}.
 *
 * Verifies random ID generation across all order type prefixes and the dedup loop behaviour
 * against a mocked {@link WmsOrderRepository}. No Spring context or database is required.
 */
class OrderIdGeneratorTest {

    // -------------------------------------------------------------------------
    // Prefix constants matching OrderType shipment prefixes
    // -------------------------------------------------------------------------
    private static final String CO_PREFIX  = "F";   // 9-digit IDs
    private static final String HAF_PREFIX = "FH";  // 8-digit IDs
    private static final String CDP_PREFIX = "FD";  // 8-digit IDs
    private static final String TRU_PREFIX = "FO";  // 8-digit IDs

    @Test
    void coOrderIdIs9Digits() {
        OrderIdGenerator generator = new OrderIdGenerator();
        long id = generator.generate(CO_PREFIX);
        assertEquals(9, String.valueOf(id).length(),
                "CO order ID (prefix 'F') must be 9 digits — got: " + id);
    }

    @Test
    void hafOrderIdIs8Digits() {
        OrderIdGenerator generator = new OrderIdGenerator();
        long id = generator.generate(HAF_PREFIX);
        assertEquals(8, String.valueOf(id).length(),
                "HAF order ID (prefix 'FH') must be 8 digits — got: " + id);
    }

    @Test
    void cdpOrderIdIs8Digits() {
        OrderIdGenerator generator = new OrderIdGenerator();
        long id = generator.generate(CDP_PREFIX);
        assertEquals(8, String.valueOf(id).length(),
                "CDP order ID (prefix 'FD') must be 8 digits — got: " + id);
    }

    @Test
    void truOrderIdIs8Digits() {
        OrderIdGenerator generator = new OrderIdGenerator();
        long id = generator.generate(TRU_PREFIX);
        assertEquals(8, String.valueOf(id).length(),
                "TRU order ID (prefix 'FO') must be 8 digits — got: " + id);
    }

    @Test
    void generatedIdIsPositive() {
        OrderIdGenerator generator = new OrderIdGenerator();
        long id = generator.generate(CO_PREFIX);
        assertTrue(id > 0, "Generated order ID must be positive — got: " + id);
    }

    @Test
    void noWmsRepoSkipsDedup() {
        // When wmsRepo is null, the generator must return immediately without any DB call
        OrderIdGenerator generator = new OrderIdGenerator((WmsOrderRepository) null);
        long id = generator.generate(CO_PREFIX);
        assertTrue(id > 0, "ID must be generated even when wmsRepo is null");
        assertEquals(9, String.valueOf(id).length());
    }

    @Test
    void skipsIdWhenAlreadyPresentInWms() {
        // First ID is present in WMS, second is not — generator must skip and return the second
        WmsOrderRepository mockRepo = mock(WmsOrderRepository.class);

        // Use argument captor pattern: first call returns true (collision), subsequent calls return false
        when(mockRepo.isOrderPresent(eq(CO_PREFIX), anyString()))
                .thenReturn(true)   // first candidate collides
                .thenReturn(false); // second candidate is free

        OrderIdGenerator generator = new OrderIdGenerator(mockRepo);
        long id = generator.generate(CO_PREFIX);

        // Must have queried WMS at least twice (once for collision, once for success)
        verify(mockRepo, atLeast(2)).isOrderPresent(eq(CO_PREFIX), anyString());
        assertTrue(id > 0, "Generator must return a valid ID after skipping a collision — got: " + id);
        assertEquals(9, String.valueOf(id).length());
    }

    @Test
    void returnsZeroWhenAllAttemptsCollide() {
        // All attempts collide — the generator must return 0 (matching original ao.jar behavior)
        WmsOrderRepository mockRepo = mock(WmsOrderRepository.class);
        when(mockRepo.isOrderPresent(anyString(), anyString())).thenReturn(true);

        OrderIdGenerator generator = new OrderIdGenerator(mockRepo);
        long id = generator.generate(CO_PREFIX);

        assertEquals(0, id,
                "Generator must return 0 when all 10 retry attempts collide with existing WMS orders");
        // verify it retried (10 attempts means 11 calls: loop is 0..10 inclusive, matching original)
        verify(mockRepo, atLeast(10)).isOrderPresent(eq(CO_PREFIX), anyString());
    }

    @Test
    void wmsRepoReceivesCorrectPrefixForCheck() {
        WmsOrderRepository mockRepo = mock(WmsOrderRepository.class);
        when(mockRepo.isOrderPresent(eq(HAF_PREFIX), anyString())).thenReturn(false);

        OrderIdGenerator generator = new OrderIdGenerator(mockRepo);
        generator.generate(HAF_PREFIX);

        // Must call isOrderPresent with the HAF prefix, not some other prefix
        verify(mockRepo).isOrderPresent(eq(HAF_PREFIX), anyString());
    }

    @Test
    void settingWmsRepoEnablesDedup() {
        OrderIdGenerator generator = new OrderIdGenerator();

        WmsOrderRepository mockRepo = mock(WmsOrderRepository.class);
        when(mockRepo.isOrderPresent(anyString(), anyString())).thenReturn(false);

        generator.setWmsRepo(mockRepo);
        long id = generator.generate(CO_PREFIX);

        verify(mockRepo, times(1)).isOrderPresent(eq(CO_PREFIX), anyString());
        assertTrue(id > 0);
    }
}
