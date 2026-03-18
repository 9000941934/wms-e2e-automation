package com.macys.mst.orderintegration.web;

import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.macys.mst.orderintegration.db.DbConnectionManager;
import com.macys.mst.orderintegration.db.WmsOrderRepository;
import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderResult;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.ShippingAddress;
import com.macys.mst.orderintegration.domain.WmsInventoryItem;
import com.macys.mst.orderintegration.service.OrderSubmissionService;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import javax.sql.DataSource;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Controller
public class OrderController {

    private final OrderSubmissionService orderService;
    private final EnvironmentConfigLoader configLoader;
    private final DbConnectionManager dbConnectionManager;

    public OrderController(
            OrderSubmissionService orderService,
            EnvironmentConfigLoader configLoader,
            DbConnectionManager dbConnectionManager) {
        this.orderService = orderService;
        this.configLoader = configLoader;
        this.dbConnectionManager = dbConnectionManager;
    }

    @GetMapping("/")
    public String index(Model model) throws IOException {
        model.addAttribute("environments", configLoader.listAvailableEnvironments());
        model.addAttribute("orderTypes", OrderType.values());
        return "order-form";
    }

    @PostMapping("/orders/submit-csv")
    public String submitCsv(
            @RequestParam String environment, @RequestParam MultipartFile csvFile, Model model)
            throws IOException {
        String csvContent = new String(csvFile.getBytes());
        List<OrderResult> results = orderService.submitOrders(environment, csvContent);
        model.addAttribute("results", results);
        model.addAttribute("environment", environment);
        return "order-status";
    }

    @PostMapping("/orders/submit-manual")
    public String submitManual(
            @RequestParam String environment,
            @RequestParam String routeAttribute,
            @RequestParam String orderType,
            @RequestParam(defaultValue = "") String street,
            @RequestParam(defaultValue = "") String city,
            @RequestParam(defaultValue = "") String state,
            @RequestParam(defaultValue = "") String zipCode,
            @RequestParam(defaultValue = "") String expectedShipDate,
            @RequestParam(defaultValue = "") String estArrivalDate,
            @RequestParam String upcQty,
            Model model)
            throws IOException {

        ShippingAddress address = new ShippingAddress(street, city, state, zipCode);
        List<OrderItem> items = parseUpcQty(upcQty);
        OrderType type = OrderType.valueOf(orderType);

        OrderRequest request =
                new OrderRequest(
                        routeAttribute, address, type, expectedShipDate, estArrivalDate, items);

        OrderResult result = orderService.submitSingleOrder(environment, request);
        model.addAttribute("results", List.of(result));
        model.addAttribute("environment", environment);
        return "order-status";
    }

    @GetMapping("/api/orders/{orderId}/db-status")
    public String dbStatus(
            @PathVariable String orderId,
            @RequestParam String environment,
            @RequestParam String fulfillmentNbr,
            Model model) {
        // Extract the shipment prefix: fulfillmentNbr minus the orderId suffix.
        // e.g. "F100000001" with orderId "100000001" yields prefix "F".
        String prefix = fulfillmentNbr.replace(orderId, "");

        DataSource ds = dbConnectionManager.getDataSource(environment);
        WmsOrderRepository repo = WmsOrderRepository.fromDataSource(ds);

        Boolean dbVerified = null;
        if (repo != null) {
            try {
                dbVerified = repo.isOrderPresent(prefix, orderId);
            } catch (Exception e) {
                dbVerified = false;
            }
        }

        model.addAttribute("dbVerified", dbVerified);
        return "fragments/db-status :: dbStatusBadge";
    }

    @GetMapping("/api/environments/test-connection")
    public String testConnection(@RequestParam String environment, Model model) {
        boolean connected;
        String message;
        try {
            connected = dbConnectionManager.testConnection(environment);
            message = connected
                    ? "Connected to " + environment + " DB"
                    : "Connection failed for " + environment;
        } catch (RuntimeException e) {
            connected = false;
            message = "Unknown environment: " + environment;
        }
        model.addAttribute("connected", connected);
        model.addAttribute("message", message);
        return "fragments/connection-status :: connectionStatus";
    }

    @GetMapping("/items/lookup")
    public String lookupItems(
            @RequestParam String environment,
            @RequestParam(defaultValue = "HFG") String prodLine,
            Model model) {
        List<WmsInventoryItem> items = orderService.lookupInventoryItems(environment, prodLine);
        model.addAttribute("items", items);
        return "fragments/item-picker :: itemPicker";
    }

    private List<OrderItem> parseUpcQty(String upcQty) {
        List<OrderItem> items = new ArrayList<>();
        if (upcQty == null || upcQty.isBlank()) return items;
        for (String pair : upcQty.split(";")) {
            if (!pair.trim().isEmpty()) {
                items.add(OrderItem.parse(pair.trim()));
            }
        }
        return items;
    }
}
