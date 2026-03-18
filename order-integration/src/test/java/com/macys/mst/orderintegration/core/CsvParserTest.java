package com.macys.mst.orderintegration.core;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderType;

import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.util.List;

class CsvParserTest {

    private final CsvParser parser = new CsvParser();

    @Test
    void parseSingleLineOrder() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,CO,,,194145406640:1
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);

        assertEquals(1, orders.size());
        OrderRequest order = orders.get(0);
        assertEquals("2RNH", order.routeAttribute());
        assertEquals(OrderType.CO, order.orderType());
        assertEquals("Kailua", order.address().city());
        assertEquals("HI", order.address().state());
        assertEquals("96734", order.address().zipCode());
        assertEquals(1, order.items().size());
        assertEquals("194145406640", order.items().get(0).upc());
        assertEquals(1, order.items().get(0).quantity());
    }

    @Test
    void parseMultiItemOrder() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                3RNH,,FAIRBANKS,AK,99701,CO,,,194145406640:1;194145406640:2
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);

        assertEquals(1, orders.size());
        assertEquals(2, orders.get(0).items().size());
        assertEquals(1, orders.get(0).items().get(0).quantity());
        assertEquals(2, orders.get(0).items().get(1).quantity());
    }

    @Test
    void parseMultipleOrders() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,CO,,,194145406640:1
                3RNH,,FAIRBANKS,AK,99701,CO,,,194145406640:1;194145406640:2
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(2, orders.size());
    }

    @Test
    void defaultsToCoWhenOrderTypeEmpty() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,,,,194145406640:1
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(OrderType.CO, orders.get(0).orderType());
    }

    @Test
    void defaultsQuantityTo2WhenMissing() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,CO,,,194145406640
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(2, orders.get(0).items().get(0).quantity());
    }

    @Test
    void skipsBlankLines() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,CO,,,194145406640:1


                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(1, orders.size());
    }

    @Test
    void stripsTrailingComma() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                2RNH,,Kailua,HI,96734,CO,,,194145406640:1,
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(1, orders.size());
        assertEquals("194145406640", orders.get(0).items().get(0).upc());
    }

    @Test
    void parsesHafOrderType() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                3RNH,,FAIRBANKS,AK,99701,HAF,,,194145406640:1
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals(OrderType.HAF, orders.get(0).orderType());
    }

    @Test
    void parsesExpectedAndArrivalDates() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                3RNH,,FAIRBANKS,AK,99701,CO,2025-09-08,2025-09-17,194145406640:1
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        assertEquals("2025-09-08", orders.get(0).expectedShipDate());
        assertEquals("2025-09-17", orders.get(0).estArrivalDate());
    }

    @Test
    void routeAttributePartsDefaultsFor3CharInput() throws IOException {
        String csv =
                """
                routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty
                RNH,,Kailua,HI,96734,CO,,,194145406640:1
                """;

        List<OrderRequest> orders = parser.parseCsvString(csv);
        String[] parts = orders.get(0).routeAttributeParts();
        // Defaults to "3RNN" when not 4 chars
        assertEquals("3", parts[0]);
        assertEquals("R", parts[1]);
    }

    @Test
    void emptyFileThrows() {
        assertThrows(IllegalArgumentException.class, () -> parser.parseCsvString(""));
    }
}
