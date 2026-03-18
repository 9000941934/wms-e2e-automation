package com.macys.mst.orderintegration.domain;

public enum OrderType {
    CO("F", "CO.xml"),
    HAF("FH", "HAF.xml"),
    CDP("FD", "CDP.xml"),
    TRU("FO", "TRU.xml");

    private final String shipmentPrefix;
    private final String templateFileName;

    OrderType(String shipmentPrefix, String templateFileName) {
        this.shipmentPrefix = shipmentPrefix;
        this.templateFileName = templateFileName;
    }

    public String getShipmentPrefix() {
        return shipmentPrefix;
    }

    public String getTemplateFileName() {
        return templateFileName;
    }

    public int orderIdLength() {
        return 10 - shipmentPrefix.length();
    }
}
