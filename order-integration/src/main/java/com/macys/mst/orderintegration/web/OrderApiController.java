package com.macys.mst.orderintegration.web;

import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderResult;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.ShippingAddress;
import com.macys.mst.orderintegration.service.OrderSubmissionService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api")
public class OrderApiController {

    private final OrderSubmissionService orderService;
    private final EnvironmentConfigLoader configLoader;

    public OrderApiController(
            OrderSubmissionService orderService, EnvironmentConfigLoader configLoader) {
        this.orderService = orderService;
        this.configLoader = configLoader;
    }

    @PostMapping("/orders")
    public ResponseEntity<List<OrderResult>> submitOrders(@RequestBody OrderSubmitRequest request)
            throws IOException {
        List<OrderResult> results;
        if (request.csvContent() != null && !request.csvContent().isBlank()) {
            results = orderService.submitOrders(request.environment(), request.csvContent());
        } else if (request.orders() != null && !request.orders().isEmpty()) {
            results = new ArrayList<>();
            for (ManualOrderInput order : request.orders()) {
                OrderRequest orderReq = order.toOrderRequest();
                OrderResult result =
                        orderService.submitSingleOrder(request.environment(), orderReq);
                results.add(result);
            }
        } else {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(results);
    }

    @GetMapping("/environments")
    public ResponseEntity<List<String>> listEnvironments() throws IOException {
        return ResponseEntity.ok(configLoader.listAvailableEnvironments());
    }

    public record OrderSubmitRequest(
            String environment, String csvContent, List<ManualOrderInput> orders) {}

    public record ManualOrderInput(
            String routeAttribute,
            String orderType,
            String street,
            String city,
            String state,
            String zipCode,
            String expectedShipDate,
            String estArrivalDate,
            String upcQty) {
        public OrderRequest toOrderRequest() {
            ShippingAddress address =
                    new ShippingAddress(
                            street != null ? street : "",
                            city != null ? city : "",
                            state != null ? state : "",
                            zipCode != null ? zipCode : "");
            OrderType type = OrderType.valueOf(orderType != null ? orderType : "CO");
            List<OrderItem> items = new ArrayList<>();
            if (upcQty != null && !upcQty.isBlank()) {
                for (String pair : upcQty.split(";")) {
                    if (!pair.trim().isEmpty()) {
                        items.add(OrderItem.parse(pair.trim()));
                    }
                }
            }
            return new OrderRequest(
                    routeAttribute,
                    address,
                    type,
                    expectedShipDate != null ? expectedShipDate : "",
                    estArrivalDate != null ? estArrivalDate : "",
                    items);
        }
    }
}
