package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.ShippingAddress;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class XmlTemplateEngineTest {

    private XmlTemplateEngine engine;
    private JmsHeaderBuilder headerBuilder;

    @BeforeEach
    void setUp() {
        engine = new XmlTemplateEngine();
        headerBuilder = new JmsHeaderBuilder();
    }

    @Test
    void generateCoOrderXmlContainsOrderId() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("123 Main St", "Portland", "OR", "97201"),
                OrderType.CO, "", "", List.of(new OrderItem("194145406640", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "123456789", "6057");

        assertTrue(xml.contains("<ns0:orderID>123456789</ns0:orderID>"));
        assertTrue(xml.contains("<ns0:fulfillmentNbr>F123456789</ns0:fulfillmentNbr>"));
        assertTrue(xml.contains("<ns0:fillLocationNbr>6057</ns0:fillLocationNbr>"));
    }

    @Test
    void generateCoOrderXmlSetsAddress() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("", "Kailua", "HI", "96734"),
                OrderType.CO, "", "", List.of(new OrderItem("194145406640", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "987654321", "6057");

        assertTrue(xml.contains("<ns0:city>Kailua</ns0:city>"));
        assertTrue(xml.contains("<ns0:state>HI</ns0:state>"));
        assertTrue(xml.contains("<ns0:zipCode>96734</ns0:zipCode>"));
    }

    @Test
    void generateCoOrderXmlSetsUpcAndQuantity() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("", "Portland", "OR", "97201"),
                OrderType.CO, "", "",
                List.of(new OrderItem("194145406640", 1), new OrderItem("733002336098", 3)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "111222333", "6057");

        assertTrue(xml.contains("<ns0:upc>194145406640</ns0:upc>"));
        assertTrue(xml.contains("<ns0:upc>733002336098</ns0:upc>"));
        assertTrue(xml.contains("<ns0:quantity>3</ns0:quantity>"));
    }

    @Test
    void generateCoOrderXmlMultipleLineItems() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("", "Portland", "OR", "97201"),
                OrderType.CO, "", "",
                List.of(
                        new OrderItem("111111111111", 1),
                        new OrderItem("222222222222", 2),
                        new OrderItem("333333333333", 3)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "444555666", "6057");

        // Verify lineIDs increment: 1, 2, 3
        assertTrue(xml.contains("<ns0:lineID>1</ns0:lineID>"));
        assertTrue(xml.contains("<ns0:lineID>2</ns0:lineID>"));
        assertTrue(xml.contains("<ns0:lineID>3</ns0:lineID>"));
    }

    @Test
    void generateCoOrderXmlSetsDeliveryType() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "2CNH",
                new ShippingAddress("", "Portland", "OR", "97201"),
                OrderType.CO, "", "", List.of(new OrderItem("194145406640", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "555666777", "6057");

        assertTrue(xml.contains("<ns0:deliveryType>2</ns0:deliveryType>"));
        assertTrue(xml.contains("<ns0:fdIndicator>C</ns0:fdIndicator>"));
    }

    @Test
    void generateHafOrderXml() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/HAF.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("", "BAKERSFIELD", "CA", "93304"),
                OrderType.HAF, "2025-09-08", "2025-09-17",
                List.of(new OrderItem("3145891165708", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "10002488", "6057");

        assertTrue(xml.contains("<ns0:shipmentID>10002488</ns0:shipmentID>"));
        assertTrue(xml.contains("<ns0:fillLocationNbr>6057</ns0:fillLocationNbr>"));
        assertTrue(xml.contains("<ns0:city>BAKERSFIELD</ns0:city>"));
        assertTrue(xml.contains("<ns0:upc>3145891165708</ns0:upc>"));
    }

    @Test
    void generateCdpOrderXml() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CDP.xml");

        OrderRequest request = new OrderRequest(
                "3CNH",
                new ShippingAddress("", "COLUMBUS", "TX", "77023"),
                OrderType.CDP, "", "",
                List.of(new OrderItem("099446142931", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "12345678", "3831");

        assertTrue(xml.contains("<ns0:shipmentID>12345678</ns0:shipmentID>"));
        assertTrue(xml.contains("<ns0:fillLocationNbr>3831</ns0:fillLocationNbr>"));
        assertTrue(xml.contains("<ns0:addressType>commercial</ns0:addressType>"));
    }

    @Test
    void generateTruOrderXml() throws IOException {
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/TRU.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("3816 Benjamin Davis Dr", "Clovis", "NM", "88101"),
                OrderType.TRU, "", "",
                List.of(new OrderItem("798919356546", 2)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "352334552", "3831");

        assertTrue(xml.contains("<ns0:orderID>352334552</ns0:orderID>"));
        assertTrue(xml.contains("<ns0:fulfillmentNbr>FO352334552</ns0:fulfillmentNbr>"));
        assertTrue(xml.contains("<ns0:fillLocationNbr>3831</ns0:fillLocationNbr>"));
        assertTrue(xml.contains("<ns0:upc>798919356546</ns0:upc>"));
        assertTrue(xml.contains("<ns0:addressType>residence</ns0:addressType>"));
    }

    @Test
    void generateCoOrderXmlLineItemExpectedShipDateHasTimeComponent() throws IOException {
        // GAP-XML-1: lineItem ns0:expectedShipDate must include time (yyyy-MM-dd-HH:mm)
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("", "Portland", "OR", "97201"),
                OrderType.CO, "", "", List.of(new OrderItem("194145406640", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "123456789", "6057");

        // The lineItem's expectedShipDate must match yyyy-MM-dd-HH:mm pattern
        // (this is inside ns0:lineItemType, different from the shipmentList ns0:expectedShipDate)
        assertTrue(xml.matches("(?s).*<ns0:lineItemType>.*<ns0:expectedShipDate>\\d{4}-\\d{2}-\\d{2}-\\d{2}:\\d{2}</ns0:expectedShipDate>.*</ns0:lineItemType>.*"),
                "lineItem ns0:expectedShipDate must be in yyyy-MM-dd-HH:mm format in generated XML");
    }

    @Test
    void generateCoOrderXmlDoesNotSetLine1() throws IOException {
        // GAP-XML-2/3: ns0:line1 must NOT be set — the original XMLPrep never sets it
        JmsHeaderBuilder.TemplateSections sections =
                headerBuilder.parseTemplateFromClasspath("xml-templates/CO.xml");

        OrderRequest request = new OrderRequest(
                "3RNH",
                new ShippingAddress("123 Main St", "Portland", "OR", "97201"),
                OrderType.CO, "", "", List.of(new OrderItem("194145406640", 1)));

        String xml = engine.generateOrderXml(sections.textBody(), request, "123456789", "6057");

        // line1 must not be overwritten with the street value from the request
        assertFalse(xml.contains("<ns0:line1>123 Main St</ns0:line1>"),
                "ns0:line1 must NOT be set in generated XML — original XMLPrep never sets it");
    }

    @Test
    void computeDateTimeStringsDefaultsDeliveryType() {
        String[] result = XmlTemplateEngine.computeDateTimeStrings("X", "", "");
        // Invalid delivery type defaults to "3"
        assertNotNull(result[0]);
        // GAP-XML-1: result[0] must be in yyyy-MM-dd-HH:mm format (includes time component)
        assertTrue(result[0].matches("\\d{4}-\\d{2}-\\d{2}-\\d{2}:\\d{2}"),
                "dateTimeStrings[0] must be in yyyy-MM-dd-HH:mm format, got: " + result[0]);
        assertNotNull(result[3]); // has -04:00 suffix
        assertTrue(result[3].endsWith("-04:00"));
    }

    @Test
    void computeDateTimeStringsUsesProvidedEstArrivalDate() {
        String[] result = XmlTemplateEngine.computeDateTimeStrings("3", "2025-09-17", "2025-09-08");
        // result[1] uses the provided expectedShipDate
        assertEquals("2025-09-08", result[1]);
        // Provided estArrivalDate overrides the computed value
        assertEquals("2025-09-17-04:00", result[3]);
        assertEquals("2025-09-17", result[4]);
    }

    @Test
    void computeDateTimeStringsResult0HasTimeComponent() {
        // GAP-XML-1: lineItem expectedShipDate must include time — verify format precisely
        String[] result = XmlTemplateEngine.computeDateTimeStrings("3", "", "");
        String nowDatePrefix = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd"));
        assertTrue(result[0].startsWith(nowDatePrefix),
                "dateTimeStrings[0] must start with today's date yyyy-MM-dd, got: " + result[0]);
        assertTrue(result[0].length() > nowDatePrefix.length(),
                "dateTimeStrings[0] must contain time component after the date, got: " + result[0]);
        // format: yyyy-MM-dd-HH:mm (total length = 16)
        assertEquals(16, result[0].length(),
                "dateTimeStrings[0] must be exactly 16 chars (yyyy-MM-dd-HH:mm), got: " + result[0]);
    }

    @Test
    void computeDateTimeStringsArrivalDateBasedOnNow() {
        // GAP-XML-4: estArrivalDate computation must start from now(), NOT from expectedShipDate.
        // Pass a past expectedShipDate — the arrival date should still be relative to today.
        String pastDate = "2020-01-01";
        String[] result = XmlTemplateEngine.computeDateTimeStrings("3", "", pastDate);

        // result[4] is the computed estArrivalDate (7 business days from now, not from 2020-01-01)
        LocalDate today = LocalDate.now();
        LocalDate arrivalDate = LocalDate.parse(result[4], DateTimeFormatter.ofPattern("yyyy-MM-dd"));
        // The arrival date must be after today (it is 7 business days ahead)
        assertTrue(arrivalDate.isAfter(today),
                "estArrivalDate must be computed from now(), not from expectedShipDate. "
                        + "Got arrival=" + result[4] + " which is not after today=" + today);
        // And it must definitely NOT be near 2020 — it would be years in the past
        assertTrue(arrivalDate.getYear() >= today.getYear(),
                "estArrivalDate must not be based on past expectedShipDate 2020-01-01, got: " + result[4]);
    }
}
