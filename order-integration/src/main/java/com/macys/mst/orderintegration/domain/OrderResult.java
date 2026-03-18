package com.macys.mst.orderintegration.domain;

import java.util.List;

public record OrderResult(
        String orderId,
        String fulfillmentNbr,
        OrderType orderType,
        List<OrderItem> items,
        boolean published,
        Boolean dbVerified,
        String error
) {
    public static OrderResult success(String orderId, String fulfillmentNbr, OrderType orderType,
                                       List<OrderItem> items, Boolean dbVerified) {
        return new OrderResult(orderId, fulfillmentNbr, orderType, items, true, dbVerified, null);
    }

    public static OrderResult failure(String orderId, OrderType orderType, String error) {
        return new OrderResult(orderId, null, orderType, List.of(), false, null, error);
    }

    public static OrderResult generated(String orderId, String fulfillmentNbr, OrderType orderType,
                                         List<OrderItem> items, Boolean dbVerified) {
        return new OrderResult(orderId, fulfillmentNbr, orderType, items, false, dbVerified, null);
    }
}
