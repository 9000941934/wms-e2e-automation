package com.macys.mst.orderintegration.domain;

import java.util.List;

public record OrderRequest(
        String routeAttribute,
        ShippingAddress address,
        OrderType orderType,
        String expectedShipDate,
        String estArrivalDate,
        List<OrderItem> items
) {
    /**
     * Parses the 4-char routeAttribute into its components:
     * [0] = deliveryType (1/2/3), [1] = fdIndicator (R/C/N),
     * [2] = POBox/Military flag, [3] = other
     */
    public String[] routeAttributeParts() {
        String ra = routeAttribute;
        if (ra == null || ra.length() != 4) {
            ra = "3RNN";
        }
        String[] parts = new String[ra.length()];
        for (int i = 0; i < ra.length(); i++) {
            parts[i] = String.valueOf(ra.charAt(i));
        }
        return parts;
    }
}
