package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.ShippingAddress;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Reader;
import java.io.StringReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Parses CSV input into OrderRequest objects.
 * Matches the original ReadInput logic: one order per CSV row,
 * keyed by routAtt, with upcQty pairs semicolon-separated.
 *
 * CSV columns: routAtt, Street(line1), city, state, zipCode, orderType, expectedShipDate, estArrivalDate, upcQty
 */
@Component
public class CsvParser {

    public List<OrderRequest> parseFile(Path csvPath) throws IOException {
        try (BufferedReader reader = Files.newBufferedReader(csvPath)) {
            return parse(reader);
        }
    }

    public List<OrderRequest> parseCsvString(String csvContent) throws IOException {
        try (BufferedReader reader = new BufferedReader(new StringReader(csvContent))) {
            return parse(reader);
        }
    }

    public List<OrderRequest> parse(Reader reader) throws IOException {
        BufferedReader buffered = reader instanceof BufferedReader br ? br : new BufferedReader(reader);
        List<OrderRequest> orders = new ArrayList<>();

        // Skip header line
        String headerLine = buffered.readLine();
        if (headerLine == null) {
            throw new IllegalArgumentException("CSV file is empty");
        }

        String line;
        while ((line = buffered.readLine()) != null) {
            // Skip blank/short lines (matches original: line.length() <= 2)
            if (line.trim().length() <= 2) {
                continue;
            }

            // Strip trailing comma or colon (matches original logic)
            if (line.endsWith(",") || line.endsWith(":")) {
                line = line.substring(0, line.length() - 1);
            }

            String[] fields = line.split(",", -1);
            if (fields.length < 9) {
                // Pad with empty strings if needed
                fields = Arrays.copyOf(fields, 9);
                for (int i = 0; i < fields.length; i++) {
                    if (fields[i] == null) fields[i] = "";
                }
            }

            String routAtt = fields[0].trim();
            String street = fields[1].trim();
            String city = fields[2].trim();
            String state = fields[3].trim();
            String zipCode = fields[4].trim();
            String orderTypeStr = fields[5].trim();
            String expectedShipDate = fields[6].trim();
            String estArrivalDate = fields[7].trim();
            String upcQtyRaw = fields[8].trim();

            // Default to CO if orderType is empty (matches original)
            OrderType orderType = orderTypeStr.isEmpty() ? OrderType.CO : OrderType.valueOf(orderTypeStr);

            ShippingAddress address = new ShippingAddress(street, city, state, zipCode);
            List<OrderItem> items = parseUpcQty(upcQtyRaw);

            orders.add(new OrderRequest(routAtt, address, orderType, expectedShipDate, estArrivalDate, items));
        }

        return orders;
    }

    private List<OrderItem> parseUpcQty(String upcQtyRaw) {
        if (upcQtyRaw == null || upcQtyRaw.isEmpty()) {
            return List.of();
        }
        String[] pairs = upcQtyRaw.split(";");
        List<OrderItem> items = new ArrayList<>();
        for (String pair : pairs) {
            if (!pair.trim().isEmpty()) {
                items.add(OrderItem.parse(pair.trim()));
            }
        }
        return items;
    }
}
