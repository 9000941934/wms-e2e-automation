package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.db.WmsOrderRepository;
import org.springframework.stereotype.Component;

import java.util.concurrent.ThreadLocalRandom;
import java.util.logging.Logger;

/**
 * Generates order IDs matching the original ao.jar DB.getNewOrder() logic.
 *
 * ID length depends on the shipment prefix length (10 minus prefix length):
 *   CO  → prefix "F"  → 9-digit ID
 *   HAF → prefix "FH" → 8-digit ID
 *   CDP → prefix "FD" → 8-digit ID
 *   TRU → prefix "FO" → 8-digit ID
 *
 * When a {@link WmsOrderRepository} is provided, the generated ID is checked against
 * WMS Oracle to avoid collision with existing orders — matching the original dedup loop.
 * When wmsRepo is null (local dev / DB unavailable), dedup is skipped and the random ID
 * is returned immediately.
 */
@Component
public class OrderIdGenerator {

    private static final Logger log = Logger.getLogger(OrderIdGenerator.class.getName());
    private static final int MAX_ATTEMPTS = 10;

    /**
     * WmsOrderRepository for deduplication checks. May be null when the WMS DB is
     * unavailable — in that case dedup is skipped (local dev fallback).
     */
    private WmsOrderRepository wmsRepo;

    /**
     * Default constructor for Spring — starts with no WMS repo (local dev mode).
     * Call {@link #setWmsRepo(WmsOrderRepository)} to enable dedup after connection.
     */
    public OrderIdGenerator() {
        this.wmsRepo = null;
    }

    /**
     * Constructor for direct instantiation with a WmsOrderRepository.
     *
     * @param wmsRepo the WMS repository used for dedup — may be null
     */
    public OrderIdGenerator(WmsOrderRepository wmsRepo) {
        this.wmsRepo = wmsRepo;
    }

    public void setWmsRepo(WmsOrderRepository wmsRepo) {
        this.wmsRepo = wmsRepo;
    }

    /**
     * Generates a unique numeric order ID for the given shipment prefix.
     *
     * Mirrors the original DB.getNewOrder(orderPrefix) exactly:
     *   int orderLength = Math.abs(orderPrefix.length() - 10)
     *   loop up to 10 times: generate random in [10^(n-1), 10^n), check WMS, return if absent
     *   return 0 if all 10 attempts collide
     *
     * @param orderPrefix the shipment prefix (F, FH, FD, FO)
     * @return the generated order ID as a long (returned as String by callers via String.valueOf)
     */
    public long generate(String orderPrefix) {
        int orderLength = Math.abs(orderPrefix.length() - 10);
        long min = (long) Math.pow(10, orderLength - 1);

        for (int i = 0; i <= MAX_ATTEMPTS; i++) {
            long oid = ThreadLocalRandom.current().nextLong(min, min * 10);

            if (wmsRepo == null) {
                // No WMS DB available — skip dedup and return immediately (local dev fallback)
                return oid;
            }

            if (!wmsRepo.isOrderPresent(orderPrefix, String.valueOf(oid))) {
                return oid;
            }

            log.warning("Order ID collision detected for " + orderPrefix + oid + " — retrying (attempt " + (i + 1) + ")");
        }

        log.severe("All " + MAX_ATTEMPTS + " order ID generation attempts collided for prefix '" + orderPrefix + "' — returning 0");
        return 0;
    }
}
