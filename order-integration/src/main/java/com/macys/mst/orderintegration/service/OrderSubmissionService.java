package com.macys.mst.orderintegration.service;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.macys.mst.orderintegration.core.CsvParser;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder.JmsProperty;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder.TemplateSections;
import com.macys.mst.orderintegration.core.OrderIdGenerator;
import com.macys.mst.orderintegration.core.XmlTemplateEngine;
import com.macys.mst.orderintegration.db.DbConnectionManager;
import com.macys.mst.orderintegration.db.WmsOrderRepository;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderResult;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.WmsInventoryItem;
import com.macys.mst.orderintegration.jms.JmsPublishException;
import com.macys.mst.orderintegration.jms.JmsPublisher;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;
import javax.sql.DataSource;

@Service
public class OrderSubmissionService {

    private static final Logger log = Logger.getLogger(OrderSubmissionService.class.getName());

    private final CsvParser csvParser;
    private final XmlTemplateEngine xmlTemplateEngine;
    private final JmsHeaderBuilder jmsHeaderBuilder;
    private final OrderIdGenerator orderIdGenerator;
    private final EnvironmentConfigLoader configLoader;
    private final JmsPublisher jmsPublisher;
    private final DbConnectionManager dbConnectionManager;

    /**
     * When false, the JMS publish step is skipped entirely and the result is {@link
     * OrderResult#generated(String, String, OrderType, java.util.List, String, Boolean)}. Defaults
     * to false so local development never requires TIBCO connectivity.
     */
    @Value("${order-integration.jms.enabled:false}")
    private boolean jmsEnabled;

    @org.springframework.beans.factory.annotation.Autowired
    public OrderSubmissionService(
            CsvParser csvParser,
            XmlTemplateEngine xmlTemplateEngine,
            JmsHeaderBuilder jmsHeaderBuilder,
            OrderIdGenerator orderIdGenerator,
            EnvironmentConfigLoader configLoader,
            JmsPublisher jmsPublisher,
            DbConnectionManager dbConnectionManager) {
        this.csvParser = csvParser;
        this.xmlTemplateEngine = xmlTemplateEngine;
        this.jmsHeaderBuilder = jmsHeaderBuilder;
        this.orderIdGenerator = orderIdGenerator;
        this.configLoader = configLoader;
        this.jmsPublisher = jmsPublisher;
        this.dbConnectionManager = dbConnectionManager;
    }

    /**
     * Processes orders from CSV content against the specified environment. Generates XML and
     * publishes JMS messages when enabled.
     */
    public List<OrderResult> submitOrders(String envName, String csvContent) throws IOException {
        EnvironmentConfig config = configLoader.loadFromClasspath(envName);
        List<OrderRequest> requests = csvParser.parseCsvString(csvContent);
        return processOrders(requests, config, envName);
    }

    public List<OrderResult> submitOrders(String envName, Path csvPath) throws IOException {
        EnvironmentConfig config = configLoader.loadFromClasspath(envName);
        List<OrderRequest> requests = csvParser.parseFile(csvPath);
        return processOrders(requests, config, envName);
    }

    /** Processes a single manual order request (from the web form). */
    public OrderResult submitSingleOrder(String envName, OrderRequest request) throws IOException {
        EnvironmentConfig config = configLoader.loadFromClasspath(envName);
        return processOrder(request, config, envName);
    }

    /** Looks up allocatable inventory items from WMS Oracle for the item picker UI. */
    public List<WmsInventoryItem> lookupInventoryItems(String envName, String prodLine) {
        try {
            DataSource ds = dbConnectionManager.getDataSource(envName);
            WmsOrderRepository repo = WmsOrderRepository.fromDataSource(ds);
            if (repo == null) return List.of();
            return repo.findAllocatableItems(prodLine, 100);
        } catch (Exception e) {
            log.warning("Item lookup failed for env '" + envName + "': " + e.getMessage());
            return List.of();
        }
    }

    private List<OrderResult> processOrders(
            List<OrderRequest> requests, EnvironmentConfig config, String envName) {
        List<OrderResult> results = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            try {
                OrderResult result = processOrder(requests.get(i), config, envName);
                results.add(result);
            } catch (Exception e) {
                log.severe("Error processing order: " + e.getMessage());
                results.add(OrderResult.failure(null, requests.get(i).orderType(), e.getMessage()));
            }

            // Replicate the original ao.jar 2-second delay between orders —
            // not before the first, not after the last.
            boolean hasMoreOrders = i < requests.size() - 1;
            if (hasMoreOrders) {
                try {
                    Thread.sleep(2000);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    log.warning("Order processing interrupted during inter-order delay");
                }
            }
        }
        return results;
    }

    private OrderResult processOrder(OrderRequest request, EnvironmentConfig config, String envName)
            throws IOException {
        OrderType type = request.orderType();
        String orderPrefix = type.getShipmentPrefix();
        long orderIdLong = orderIdGenerator.generate(orderPrefix);
        String orderId = String.valueOf(orderIdLong);
        String fulfillmentNbr = orderPrefix + orderId;
        String fillLocationNbr = config.fillLocationNbr();

        // Parse the template to get the text body and JMS properties
        String templateResource = "xml-templates/" + type.getTemplateFileName();
        TemplateSections sections = jmsHeaderBuilder.parseTemplateFromClasspath(templateResource);
        Map<String, JmsProperty> jmsProperties =
                jmsHeaderBuilder.parseJmsProperties(sections.headerProperties());

        // Generate order XML
        String orderXml =
                xmlTemplateEngine.generateOrderXml(
                        sections.textBody(), request, orderId, fillLocationNbr);

        // GAP-MAIN-1: strip newlines from XML before JMS publish (matches original
        // inxml.replaceAll("[\n\r]", ""))
        String jmsBody = orderXml.replaceAll("[\n\r]", "");

        // Attempt JMS publish — non-fatal on failure
        boolean published =
                attemptPublish(config, jmsBody, jmsProperties, orderId, fillLocationNbr);

        log.info("Processed order: " + orderId);

        // dbVerified is always null — WMS DB confirmation is no longer polled post-publish;
        // users can use the refresh button on the order status page instead.
        Boolean dbVerified = null;
        if (published) {
            return OrderResult.success(orderId, fulfillmentNbr, type, request.items(), dbVerified);
        }
        return OrderResult.generated(orderId, fulfillmentNbr, type, request.items(), dbVerified);
    }

    /**
     * Attempts to publish the order XML via JMS.
     *
     * <p>Returns {@code true} when JMS publish succeeds. Returns {@code false} when JMS is disabled
     * or publish fails — callers treat false as "JMS not attempted / failed".
     */
    private boolean attemptPublish(
            EnvironmentConfig config,
            String jmsBody,
            Map<String, JmsProperty> jmsProperties,
            String orderId,
            String fillLocationNbr) {
        if (!jmsEnabled) {
            log.info(
                    "JMS publish disabled (order-integration.jms.enabled=false) — skipping publish"
                            + " for order '"
                            + orderId
                            + "'");
            return false;
        }

        try {
            jmsPublisher.publish(config, jmsBody, jmsProperties, orderId, fillLocationNbr);
        } catch (JmsPublishException e) {
            log.warning(
                    "JMS publish failed for order '"
                            + orderId
                            + "' (non-fatal): "
                            + e.getMessage());
            return false;
        }

        return true;
    }
}
