package com.macys.mst.orderintegration.jms;

import com.macys.mst.orderintegration.config.EnvironmentConfig;
import com.macys.mst.orderintegration.config.EnvironmentConfigLoader;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder.JmsProperty;
import org.springframework.stereotype.Component;

import javax.jms.Connection;
import javax.jms.ConnectionFactory;
import javax.jms.DeliveryMode;
import javax.jms.Destination;
import javax.jms.MessageProducer;
import javax.jms.Session;
import javax.jms.TextMessage;
import java.util.Map;
import java.util.logging.Logger;

/**
 * Publishes an order XML payload as a JMS {@link TextMessage} to TIBCO EMS.
 *
 * <p>Mirrors the publish logic from the original {@code ao.jar} Main class:
 * <ul>
 *   <li>Non-transacted session with AUTO_ACKNOWLEDGE</li>
 *   <li>PERSISTENT delivery mode on the producer</li>
 *   <li>The five standard JMS headers (JMSTimestamp, JMSDestination, JMSDeliveryMode,
 *       JMSDeliveryTime, JMSPriority) are set as StringProperty, matching original behaviour</li>
 *   <li>{@code orderID} is set as LongProperty with the actual runtime order ID value</li>
 *   <li>{@code fillLocationNbr} is set first as IntProperty (template value) then overridden
 *       as LongProperty (actual runtime value) — matching original two-step sequence</li>
 *   <li>{@code emsUser} is used as-is (not Base64-decoded); only {@code emsPass} is decoded</li>
 * </ul>
 */
@Component
public class JmsPublisher {

    private static final Logger log = Logger.getLogger(JmsPublisher.class.getName());

    private final EmsConnectionFactory connectionFactory;

    public JmsPublisher(EmsConnectionFactory connectionFactory) {
        this.connectionFactory = connectionFactory;
    }

    /**
     * Publishes {@code orderXml} as a JMS TextMessage to the destination defined in {@code config}.
     *
     * @param config          environment config (server URL, credentials, SSL, topic/queue name)
     * @param orderXml        the generated order XML to use as the message body
     * @param jmsProperties   typed properties parsed from the XML template
     * @param orderId         the actual order ID — overrides the template placeholder
     * @param fillLocationNbr the actual fill location number — overrides the template placeholder
     * @throws JmsPublishException if connection or message delivery fails
     */
    public void publish(EnvironmentConfig config,
                        String orderXml,
                        Map<String, JmsProperty> jmsProperties,
                        String orderId,
                        String fillLocationNbr) {

        ConnectionFactory factory = connectionFactory.createConnectionFactory(config);
        Connection connection = null;
        Session session = null;
        MessageProducer producer = null;

        try {
            // GAP-EMS-2: emsUser is plain text — do NOT Base64-decode it; only the password is encoded
            String emsUser = config.emsUser();
            String emsPass = EnvironmentConfigLoader.decodeBase64(config.emsPass());

            connection = factory.createConnection(emsUser, emsPass);
            session = connection.createSession(false, Session.AUTO_ACKNOWLEDGE);

            Destination destination = resolveDestination(config, session);
            producer = session.createProducer(destination);
            producer.setDeliveryMode(DeliveryMode.PERSISTENT);

            TextMessage message = session.createTextMessage(orderXml);
            setMessageProperties(message, jmsProperties, orderId, fillLocationNbr);

            producer.send(message);
            log.info("JMS message published for order '" + orderId + "' to " + destination);

        } catch (Exception e) {
            throw new JmsPublishException(orderId, e);
        } finally {
            closeQuietly(producer, session, connection);
        }
    }

    private Destination resolveDestination(EnvironmentConfig config, Session session) throws Exception {
        if (config.usesTopic()) {
            return session.createTopic(config.topicName());
        }
        if (config.usesQueue()) {
            return session.createQueue(config.queueName());
        }
        throw new IllegalArgumentException(
                "Environment config has neither topicName nor queueName set — cannot resolve JMS destination");
    }

    /**
     * Sets typed custom properties on the message from the parsed template map.
     *
     * <p>Rules applied in order (matching the original ao.jar HeaderPrep.setMsgwithPrep):
     * <ol>
     *   <li>GAP-JMS-1: The five standard JMS headers (JMSTimestamp, JMSDestination,
     *       JMSDeliveryMode, JMSDeliveryTime, JMSPriority) ARE set as StringProperty.
     *       JMSDestination extracts the name from "Topic[name]" notation.
     *       JMSMessageID is not set (original does not set it either).</li>
     *   <li>Overridable keys ({@code orderID}, {@code fillLocationNbr}) receive the actual
     *       runtime values in their correct types.</li>
     *   <li>GAP-JMS-2: {@code orderID} is set as LongProperty, not StringProperty.</li>
     *   <li>GAP-JMS-3: {@code fillLocationNbr} is first set as IntProperty (template value),
     *       then immediately overridden as LongProperty (actual runtime value) — exactly matching
     *       the original two-step behaviour.</li>
     *   <li>All other properties are set by their declared type: String, Long, Integer, Boolean.</li>
     * </ol>
     */
    private void setMessageProperties(TextMessage message,
                                       Map<String, JmsProperty> jmsProperties,
                                       String orderId,
                                       String fillLocationNbr) throws Exception {

        for (Map.Entry<String, JmsProperty> entry : jmsProperties.entrySet()) {
            JmsProperty prop = entry.getValue();
            String key = prop.key();
            String rawValue = prop.value();

            // GAP-JMS-1: set the 5 specific standard JMS headers as String properties (matching original)
            if (key.equals("JMSTimestamp")) {
                message.setStringProperty(key, rawValue);
                continue;
            }
            if (key.equals("JMSDestination")) {
                // Extract topic/queue name from "Topic[name]" or "Queue[name]" notation
                String destValue = rawValue;
                if (rawValue.contains("[") && rawValue.contains("]")) {
                    destValue = rawValue.split("\\[")[1].split("]")[0];
                }
                message.setStringProperty(key, destValue);
                continue;
            }
            if (key.equals("JMSDeliveryMode")) {
                message.setStringProperty(key, rawValue);
                continue;
            }
            if (key.equals("JMSDeliveryTime")) {
                message.setStringProperty(key, rawValue);
                continue;
            }
            if (key.equals("JMSPriority")) {
                message.setStringProperty(key, rawValue);
                continue;
            }

            // All other JMS-prefixed headers (e.g. JMSMessageID) are not set — broker manages them
            if (key.startsWith("JMS") && !key.equals("JMSXDeliveryCount")) {
                continue;
            }

            // GAP-JMS-2: orderID must be LongProperty with the actual runtime order ID
            if (key.equals("orderID")) {
                message.setLongProperty(key, Long.parseLong(orderId));
                continue;
            }

            // GAP-JMS-3: fillLocationNbr — first set IntProperty from template, then override with LongProperty
            // This two-step sequence exactly matches the original HeaderPrep behaviour.
            if (key.equals("fillLocationNbr")) {
                try {
                    message.setIntProperty(key, Integer.parseInt(rawValue));
                } catch (NumberFormatException ignored) {
                    // template placeholder may not be a valid int — proceed to Long override
                }
                message.setLongProperty(key, Long.parseLong(fillLocationNbr));
                continue;
            }

            setTypedProperty(message, prop);
        }
    }

    private void setTypedProperty(TextMessage message, JmsProperty prop) throws Exception {
        String key = prop.key();
        String value = prop.value();

        switch (prop.type().toLowerCase()) {
            case "long"    -> message.setLongProperty(key, Long.parseLong(value));
            case "integer",
                 "int"     -> message.setIntProperty(key, Integer.parseInt(value));
            case "boolean" -> message.setBooleanProperty(key, Boolean.parseBoolean(value));
            // string is the default — also handles any unrecognised type tag
            default        -> message.setStringProperty(key, value);
        }
    }

    private void closeQuietly(MessageProducer producer, Session session, Connection connection) {
        if (producer != null) {
            try { producer.close(); } catch (Exception e) {
                log.warning("Failed to close JMS producer: " + e.getMessage());
            }
        }
        if (session != null) {
            try { session.close(); } catch (Exception e) {
                log.warning("Failed to close JMS session: " + e.getMessage());
            }
        }
        if (connection != null) {
            try { connection.close(); } catch (Exception e) {
                log.warning("Failed to close JMS connection: " + e.getMessage());
            }
        }
    }
}
