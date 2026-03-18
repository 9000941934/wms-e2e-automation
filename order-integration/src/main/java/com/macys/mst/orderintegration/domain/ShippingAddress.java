package com.macys.mst.orderintegration.domain;

public record ShippingAddress(
        String line1,
        String city,
        String state,
        String zipCode
) {
    public boolean hasLine1() {
        return line1 != null && !line1.isEmpty();
    }

    public boolean hasCity() {
        return city != null && !city.isEmpty();
    }

    public boolean hasState() {
        return state != null && !state.isEmpty();
    }

    public boolean hasZipCode() {
        return zipCode != null && !zipCode.isEmpty();
    }
}
