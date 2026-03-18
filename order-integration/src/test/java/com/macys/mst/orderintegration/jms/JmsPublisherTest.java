package com.macys.mst.orderintegration.jms;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder.JmsProperty;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.jms.Connection;
import javax.jms.ConnectionFactory;
import javax.jms.DeliveryMode;
import javax.jms.MessageProducer;
import javax.jms.Queue;
import javax.jms.Session;
import javax.jms.TextMessage;
import javax.jms.Topic;

/**
 * Verifies that {@link JmsPublisher} constructs, sends, and cleans up JMS resources correctly.
 *
 * <p>All JMS infrastructure (ConnectionFactory, Connection, Session, MessageProducer, TextMessage)
 * is mocked so tests run without a live TIBCO EMS server.
 */
class JmsPublisherTest {

    private EmsConnectionFactory emsConnectionFactory;
    private ConnectionFactory mockConnectionFactory;
    private Connection mockConnection;
    private Session mockSession;
    private MessageProducer mockProducer;
    private TextMessage mockMessage;
    private JmsPublisher publisher;

    private static final String ORDER_XML = "<order><id>100000001</id></order>";
    private static final String ORDER_ID = "100000001";
    private static final String FILL_LOCATION = "6057";

    @BeforeEach
    void setUp() throws Exception {
        emsConnectionFactory = mock(EmsConnectionFactory.class);
        mockConnectionFactory = mock(ConnectionFactory.class);
        mockConnection = mock(Connection.class);
        mockSession = mock(Session.class);
        mockProducer = mock(MessageProducer.class);
        mockMessage = mock(TextMessage.class);

        when(emsConnectionFactory.createConnectionFactory(any())).thenReturn(mockConnectionFactory);
        when(mockConnectionFactory.createConnection(anyString(), anyString()))
                .thenReturn(mockConnection);
        when(mockConnection.createSession(eq(false), eq(Session.AUTO_ACKNOWLEDGE)))
                .thenReturn(mockSession);
        when(mockSession.createTextMessage(anyString())).thenReturn(mockMessage);

        publisher = new JmsPublisher(emsConnectionFactory);
    }

    @Test
    void setsMessageBodyToOrderXml() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        publisher.publish(topicConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        verify(mockSession).createTextMessage(ORDER_XML);
    }

    @Test
    void setsDeliveryModeToPersistent() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        publisher.publish(topicConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        verify(mockProducer).setDeliveryMode(DeliveryMode.PERSISTENT);
    }

    @Test
    void setsStringPropertyCorrectly() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("orderTypeCode", new JmsProperty("orderTypeCode", "string", "Digital"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        verify(mockMessage).setStringProperty("orderTypeCode", "Digital");
    }

    @Test
    void setsLongPropertyCorrectly() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("orderID", new JmsProperty("orderID", "long", "892957166"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        // GAP-JMS-2: orderID must be set as LongProperty with the actual runtime order ID value
        verify(mockMessage).setLongProperty("orderID", Long.parseLong(ORDER_ID));
        verify(mockMessage, never()).setStringProperty(eq("orderID"), anyString());
    }

    @Test
    void setsLongPropertyForNonOverridableKey() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("shipmentCount", new JmsProperty("shipmentCount", "long", "3"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        verify(mockMessage).setLongProperty("shipmentCount", 3L);
    }

    @Test
    void setsIntegerPropertyCorrectly() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("priority", new JmsProperty("priority", "integer", "4"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        verify(mockMessage).setIntProperty("priority", 4);
    }

    @Test
    void setsBooleanPropertyCorrectly() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("expedited", new JmsProperty("expedited", "boolean", "true"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        verify(mockMessage).setBooleanProperty("expedited", true);
    }

    @Test
    void overridesOrderIdWithActualValue() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("orderID", new JmsProperty("orderID", "long", "999999999"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        // GAP-JMS-2: must use the actual ORDER_ID as LongProperty, not the template placeholder
        verify(mockMessage).setLongProperty("orderID", Long.parseLong(ORDER_ID));
        verify(mockMessage, never()).setStringProperty(eq("orderID"), anyString());
    }

    @Test
    void overridesFillLocationNbrWithActualValue() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("fillLocationNbr", new JmsProperty("fillLocationNbr", "integer", "0000"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        // GAP-JMS-3: fillLocationNbr must be set as LongProperty with the actual runtime value
        verify(mockMessage).setLongProperty("fillLocationNbr", Long.parseLong(FILL_LOCATION));
        verify(mockMessage, never()).setStringProperty(eq("fillLocationNbr"), anyString());
    }

    @Test
    void setsStandardJmsHeadersAsStringProperties() throws Exception {
        // GAP-JMS-1: the original ao.jar explicitly sets JMSTimestamp, JMSDestination,
        // JMSDeliveryMode, JMSDeliveryTime, JMSPriority as StringProperty on every message.
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props = new LinkedHashMap<>();
        props.put("JMSTimestamp", new JmsProperty("JMSTimestamp", "string", "1234567890"));
        props.put("JMSDestination", new JmsProperty("JMSDestination", "string", "Topic[MY.TOPIC]"));
        props.put("JMSDeliveryMode", new JmsProperty("JMSDeliveryMode", "string", "PERSISTENT"));
        props.put("JMSDeliveryTime", new JmsProperty("JMSDeliveryTime", "string", "0"));
        props.put("JMSPriority", new JmsProperty("JMSPriority", "string", "4"));
        props.put("orderTypeCode", new JmsProperty("orderTypeCode", "string", "Digital"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        // All five standard JMS headers must be set as StringProperty
        verify(mockMessage).setStringProperty("JMSTimestamp", "1234567890");
        // JMSDestination: topic name extracted from "Topic[MY.TOPIC]" notation
        verify(mockMessage).setStringProperty("JMSDestination", "MY.TOPIC");
        verify(mockMessage).setStringProperty("JMSDeliveryMode", "PERSISTENT");
        verify(mockMessage).setStringProperty("JMSDeliveryTime", "0");
        verify(mockMessage).setStringProperty("JMSPriority", "4");
        // Non-JMS custom properties must also be set
        verify(mockMessage).setStringProperty("orderTypeCode", "Digital");
    }

    @Test
    void skipsJmsMessageIdAndOtherUnlistedJmsHeaders() throws Exception {
        // JMSMessageID is present in templates but the original never sets it — it must remain
        // skipped
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        Map<String, JmsProperty> props =
                Map.of("JMSMessageID", new JmsProperty("JMSMessageID", "string", "ID:some-id-123"));

        publisher.publish(topicConfig(), ORDER_XML, props, ORDER_ID, FILL_LOCATION);

        verify(mockMessage, never()).setStringProperty(eq("JMSMessageID"), anyString());
    }

    @Test
    void usesRawEmsUserWithoutDecoding() throws Exception {
        // GAP-EMS-2: emsUser is plain text — must be passed as-is, not Base64-decoded.
        // The original: emsUserName = props.properties.getEmsUser() (no decode)
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        // Config where emsUser is a plain text username (not Base64-encoded)
        EnvironmentConfig plainUserConfig =
                new EnvironmentConfig(
                        null,
                        null,
                        null,
                        "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                        "",
                        "ssl://ems-host:7375",
                        "admd2cwms", // plain text emsUser — must be used as-is
                        Base64.getEncoder().encodeToString("emspass".getBytes()),
                        "./certs/WMSESSNP.P12",
                        "./certs/MacysRootCA.pem",
                        Base64.getEncoder().encodeToString("sslpass".getBytes()),
                        FILL_LOCATION);

        publisher.publish(plainUserConfig, ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        // The connection must be created with the raw username, not a decoded version
        verify(mockConnectionFactory).createConnection(eq("admd2cwms"), anyString());
    }

    @Test
    void publishesToTopicWhenConfigUsesTopic() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic("M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1")).thenReturn(mockTopic);
        when(mockSession.createProducer(mockTopic)).thenReturn(mockProducer);

        publisher.publish(topicConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        verify(mockSession).createTopic("M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1");
        verify(mockSession, never()).createQueue(anyString());
    }

    @Test
    void publishesToQueueWhenConfigUsesQueue() throws Exception {
        Queue mockQueue = mock(Queue.class);
        when(mockSession.createQueue("MY.ORDER.QUEUE")).thenReturn(mockQueue);
        when(mockSession.createProducer(mockQueue)).thenReturn(mockProducer);

        publisher.publish(queueConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        verify(mockSession).createQueue("MY.ORDER.QUEUE");
        verify(mockSession, never()).createTopic(anyString());
    }

    @Test
    void closesConnectionInFinally() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);

        publisher.publish(topicConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION);

        verify(mockProducer).close();
        verify(mockSession).close();
        verify(mockConnection).close();
    }

    @Test
    void closesConnectionEvenWhenSendFails() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);
        doThrow(new javax.jms.JMSException("EMS server unavailable"))
                .when(mockProducer)
                .send(any());

        assertThrows(
                JmsPublishException.class,
                () ->
                        publisher.publish(
                                topicConfig(), ORDER_XML, Map.of(), ORDER_ID, FILL_LOCATION),
                "JmsPublishException must be thrown when producer.send() fails");

        // Connection must still be closed despite the failure
        verify(mockConnection).close();
        verify(mockSession).close();
    }

    @Test
    void wrapsExceptionInJmsPublishException() throws Exception {
        Topic mockTopic = mock(Topic.class);
        when(mockSession.createTopic(anyString())).thenReturn(mockTopic);
        when(mockSession.createProducer(any())).thenReturn(mockProducer);
        doThrow(new javax.jms.JMSException("Connection refused")).when(mockProducer).send(any());

        JmsPublishException thrown =
                assertThrows(
                        JmsPublishException.class,
                        () ->
                                publisher.publish(
                                        topicConfig(),
                                        ORDER_XML,
                                        Map.of(),
                                        ORDER_ID,
                                        FILL_LOCATION));

        assertEquals(
                true,
                thrown.getMessage().contains(ORDER_ID),
                "JmsPublishException message must reference the order ID for diagnosability");
    }

    // -------------------------------------------------------------------------
    // Test data builders
    // -------------------------------------------------------------------------

    private EnvironmentConfig topicConfig() {
        return new EnvironmentConfig(
                null,
                null,
                null,
                "M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1",
                "",
                "ssl://ems-host:7375",
                Base64.getEncoder().encodeToString("emsuser".getBytes()),
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                "./certs/WMSESSNP.P12",
                "./certs/MacysRootCA.pem",
                Base64.getEncoder().encodeToString("sslpass".getBytes()),
                FILL_LOCATION);
    }

    private EnvironmentConfig queueConfig() {
        return new EnvironmentConfig(
                null,
                null,
                null,
                "",
                "MY.ORDER.QUEUE",
                "tcp://ems-host:7222",
                Base64.getEncoder().encodeToString("emsuser".getBytes()),
                Base64.getEncoder().encodeToString("emspass".getBytes()),
                null,
                null,
                null,
                FILL_LOCATION);
    }
}
