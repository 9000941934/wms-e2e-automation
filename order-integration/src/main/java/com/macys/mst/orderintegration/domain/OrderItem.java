package com.macys.mst.orderintegration.domain;

public record OrderItem(String upc, int quantity) {

    public static OrderItem parse(String upcQtyPair) {
        String[] parts = upcQtyPair.split(":");
        String upc = parts[0].trim();
        int qty = parts.length > 1 ? Integer.parseInt(parts[1].trim()) : 2;
        return new OrderItem(upc, qty);
    }
}
