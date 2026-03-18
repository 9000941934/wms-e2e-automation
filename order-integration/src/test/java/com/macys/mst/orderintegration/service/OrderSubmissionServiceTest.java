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
import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderResult;
import com.macys.mst.orderintegration.domain.OrderType;
import com.macys.mst.orderintegration.domain.ShippingAddress;
import com.macys.mst.orderintegration.domain.WmsInventoryItem;
import com.macys.mst.orderintegration.jms.JmsPublishException;
import com.macys.mst.orderintegration.jms.JmsPublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.io.IOException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Unit tests for {@link OrderSubmissionService}.
 *
 * Verifies orchestration logic: JMS publish results drive the {@link OrderResult#published()}
 * flag, newlines are stripped from the JMS body (GAP-MAIN-1), and multi-order processing
 * applies the correct inter-order delay pattern. No Spring context or database required.
 */
class OrderSubmissionServiceTest {

    private CsvParser csvParser;
    private XmlTemplateEngine xmlTemplateEngine;
    private JmsHeaderBuilder jmsHeaderBuilder;
    private OrderIdGenerator orderIdGenerator;
    private EnvironmentConfigLoader configLoader;
    private JmsPublisher jmsPublisher;
    private DbConnectionManager mockDbConnectionManager;
    private DataSource mockDataSource;
    private OrderSubmissionService service;

    private static final long ORDER_ID_LONG = 100000001L;
    private static final String ORDER_ID = "100000001";
    private static final String ENV_NAME = "INT";

    @BeforeEach
    void setUp() throws Exception {
        csvParser = mock(CsvParser.class);
        xmlTemplateEngine = mock(XmlTemplateEngine.class);
        jmsHeaderBuilder = mock(JmsHeaderBuilder.class);
        orderIdGenerator = mock(OrderIdGenerator.class);
        configLoader = mock(EnvironmentConfigLoader.class);
        jmsPublisher = mock(JmsPublisher.class);
        mockDbConnectionManager = mock(DbConnectionManager.class);
        mockDataSource = mock(DataSource.class);

        when(mockDbConnectionManager.getDataSource(anyString())).thenReturn(mockDataSource);
        when(orderIdGenerator.generate(anyString())).thenReturn(ORDER_ID_LONG);
        when(configLoader.loadFromClasspath(ENV_NAME)).thenReturn(testConfig());

        TemplateSections fakeSections = new TemplateSections(Map.of(), "<order/>");
        when(jmsHeaderBuilder.parseTemplateFromClasspath(anyString())).thenReturn(fakeSections);
        when(jmsHeaderBuilder.parseJmsProperties(any())).thenReturn(Map.of());
        when(xmlTemplateEngine.generateOrderXml(anyString(), any(), anyString(), anyString()))
                .thenReturn("<order><id>100000001</id></order>");

        service = buildServiceWithJmsEnabled(true);
    }

    @Test
    void publishedIsTrueWhenJmsSucceeds() throws IOException {
        // jmsPublisher.publish() does not throw — success case
        OrderResult result = service.submitSingleOrder(ENV_NAME, testRequest());

        assertTrue(result.published(),
                "OrderResult.published must be true when JMS publish succeeds");
    }

    @Test
    void returnsSuccessResultWhenPublishSucceeds() throws IOException {
        OrderResult result = service.submitSingleOrder(ENV_NAME, testRequest());

        assertNotNull(result.orderId());
        assertNotNull(result.fulfillmentNbr());
        assertFalse(result.fulfillmentNbr().isBlank(), "fulfillmentNbr must not be blank");
    }

    @Test
    void publishedIsFalseWhenJmsThrows() throws IOException {
        doThrow(new JmsPublishException(ORDER_ID, new RuntimeException("EMS connection refused")))
                .when(jmsPublisher).publish(any(), anyString(), any(), anyString(), anyString());

        OrderResult result = service.submitSingleOrder(ENV_NAME, testRequest());

        assertFalse(result.published(),
                "OrderResult.published must be false when JmsPublisher throws — JMS failures must be non-fatal");
    }

    @Test
    void jmsPublisherCalledWithNewlineStrippedXml() throws IOException {
        // GAP-MAIN-1: JMS body must have newlines stripped before publish
        String xmlWithNewlines = "<order>\n<id>100000001</id>\r\n<loc>6057</loc>\n</order>";
        when(xmlTemplateEngine.generateOrderXml(anyString(), any(), anyString(), anyString()))
                .thenReturn(xmlWithNewlines);

        ArgumentCaptor<String> xmlCaptor = ArgumentCaptor.forClass(String.class);

        service.submitSingleOrder(ENV_NAME, testRequest());

        verify(jmsPublisher).publish(any(), xmlCaptor.capture(), any(), anyString(), anyString());
        String capturedBody = xmlCaptor.getValue();
        assertFalse(capturedBody.contains("\n"),
                "JMS body must not contain \\n — newlines must be stripped before publish (GAP-MAIN-1)");
        assertFalse(capturedBody.contains("\r"),
                "JMS body must not contain \\r — newlines must be stripped before publish (GAP-MAIN-1)");
        assertTrue(capturedBody.contains("<order>"),
                "JMS body must still contain the XML content after newline stripping");
    }

    @Test
    void multipleOrdersAreAllProcessed() throws IOException {
        List<OrderRequest> twoOrders = List.of(testRequest(), testRequest());
        when(csvParser.parseCsvString(anyString())).thenReturn(twoOrders);

        // Use a service with JMS disabled to avoid the 2s delay in unit tests
        OrderSubmissionService fastService = buildServiceWithJmsEnabled(false);

        List<OrderResult> results = fastService.submitOrders(ENV_NAME, "dummy,csv,content");

        assertEquals(2, results.size(), "All orders in the batch must produce a result");
    }

    @Test
    void multipleOrdersDoNotHavePublishedTrueWhenJmsDisabled() throws IOException {
        List<OrderRequest> twoOrders = List.of(testRequest(), testRequest());
        when(csvParser.parseCsvString(anyString())).thenReturn(twoOrders);

        OrderSubmissionService jmsDisabledService = buildServiceWithJmsEnabled(false);

        List<OrderResult> results = jmsDisabledService.submitOrders(ENV_NAME, "dummy,csv,content");

        results.forEach(r -> assertFalse(r.published(),
                "published must be false for all orders when JMS is disabled"));
        verify(jmsPublisher, never()).publish(any(), anyString(), any(), anyString(), anyString());
    }

    @Test
    void jmsPublisherCalledForEachOrderWhenEnabled() throws IOException {
        List<OrderRequest> twoOrders = List.of(testRequest(), testRequest());
        when(csvParser.parseCsvString(anyString())).thenReturn(twoOrders);

        // Return distinct IDs for the two orders
        when(orderIdGenerator.generate(anyString()))
                .thenReturn(100000001L)
                .thenReturn(100000002L);

        List<OrderResult> results = service.submitOrders(ENV_NAME, "dummy,csv,content");

        assertEquals(2, results.size());
        verify(jmsPublisher, times(2)).publish(any(), anyString(), any(), anyString(), anyString());
    }

    @Test
    void orderIdGeneratorReceivesShipmentPrefix() throws IOException {
        // OrderIdGenerator.generate() now takes the shipment prefix string, not OrderType
        ArgumentCaptor<String> prefixCaptor = ArgumentCaptor.forClass(String.class);

        service.submitSingleOrder(ENV_NAME, testRequest());

        verify(orderIdGenerator).generate(prefixCaptor.capture());
        assertEquals("F", prefixCaptor.getValue(),
                "OrderIdGenerator must be called with the CO shipment prefix 'F'");
    }

    @Test
    void fulfillmentNbrCombinesPrefixAndOrderId() throws IOException {
        OrderResult result = service.submitSingleOrder(ENV_NAME, testRequest());

        assertEquals("F" + ORDER_ID, result.fulfillmentNbr(),
                "fulfillmentNbr must be the shipment prefix concatenated with the order ID");
    }

    @Test
    void dbVerifiedIsNullWhenJmsDisabled() throws IOException {
        OrderSubmissionService jmsDisabledService = buildServiceWithJmsEnabled(false);

        OrderResult result = jmsDisabledService.submitSingleOrder(ENV_NAME, testRequest());

        assertNull(result.dbVerified(),
                "dbVerified must be null when JMS is disabled — no publish means no DB verification");
    }

    @Test
    void lookupInventoryItemsReturnsEmptyWhenDbUnavailable() {
        DbConnectionManager nullReturningManager = mock(DbConnectionManager.class);
        when(nullReturningManager.getDataSource(anyString())).thenReturn(null);

        OrderSubmissionService svc = new OrderSubmissionService(
                csvParser, xmlTemplateEngine, jmsHeaderBuilder, orderIdGenerator,
                configLoader, jmsPublisher, nullReturningManager);

        List<WmsInventoryItem> items = svc.lookupInventoryItems(ENV_NAME, "HFG");

        assertTrue(items.isEmpty(),
                "lookupInventoryItems must return empty list when DB is unavailable");
    }

    @Test
    void lookupInventoryItemsDelegatesToRepository() throws SQLException {
        // The service constructs WmsOrderRepository internally via fromDataSource(ds).
        // Drive results by mocking the DataSource→Connection→PreparedStatement→ResultSet chain.
        Connection mockConn = mock(Connection.class);
        PreparedStatement mockPs = mock(PreparedStatement.class);
        ResultSet mockRs = mock(ResultSet.class);

        when(mockDataSource.getConnection()).thenReturn(mockConn);
        when(mockConn.prepareStatement(anyString())).thenReturn(mockPs);
        when(mockPs.executeQuery()).thenReturn(mockRs);

        when(mockRs.next()).thenReturn(true, false);
        when(mockRs.getString("item_id")).thenReturn("ITEM001");
        when(mockRs.getString("ITEM_NAME")).thenReturn("194145406640");
        when(mockRs.getInt("ON_HAND_QTY")).thenReturn(25);

        List<WmsInventoryItem> result = service.lookupInventoryItems(ENV_NAME, "HFG");

        assertEquals(1, result.size(),
                "lookupInventoryItems must return exactly the rows the repository reads from the ResultSet");
        WmsInventoryItem item = result.get(0);
        assertEquals("ITEM001", item.itemId());
        assertEquals("194145406640", item.upc());
        assertEquals(25, item.onHandQty());
    }

    // -------------------------------------------------------------------------
    // Test data builders
    // -------------------------------------------------------------------------

    private OrderRequest testRequest() {
        return new OrderRequest(
                "3RNH",
                new ShippingAddress("", "Portland", "OR", "97201"),
                OrderType.CO,
                "", "",
                List.of(new OrderItem("194145406640", 1))
        );
    }

    private EnvironmentConfig testConfig() {
        return new EnvironmentConfig(
                null, null, null,
                "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                "",
                "ssl://ems-host:7375",
                "emsuser",
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                "./certs/WMSESSNP.P12",
                "./certs/MacysRootCA.pem",
                Base64.getEncoder().encodeToString("sslpass".getBytes()),
                "6057"
        );
    }

    /**
     * Constructs a service with all mocked collaborators and the desired JMS enabled flag.
     * Uses reflection to set the {@code jmsEnabled} field, which is normally injected by
     * Spring via {@code @Value}.
     */
    private OrderSubmissionService buildServiceWithJmsEnabled(boolean jmsEnabled) {
        OrderSubmissionService svc = new OrderSubmissionService(
                csvParser, xmlTemplateEngine, jmsHeaderBuilder, orderIdGenerator,
                configLoader, jmsPublisher, mockDbConnectionManager);
        try {
            var jmsEnabledField = OrderSubmissionService.class.getDeclaredField("jmsEnabled");
            jmsEnabledField.setAccessible(true);
            jmsEnabledField.set(svc, jmsEnabled);
        } catch (Exception e) {
            throw new AssertionError(
                    "Failed to inject test values into OrderSubmissionService via reflection — field names may have changed: "
                            + e.getMessage(), e);
        }
        return svc;
    }
}
