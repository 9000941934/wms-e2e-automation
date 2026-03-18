package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.core.JmsHeaderBuilder.JmsProperty;
import com.macys.mst.orderintegration.core.JmsHeaderBuilder.TemplateSections;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class JmsHeaderBuilderTest {

    private JmsHeaderBuilder builder;

    @BeforeEach
    void setUp() {
        builder = new JmsHeaderBuilder();
    }

    @Test
    void parseCoTemplateExtractsAllSections() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/CO.xml");

        assertFalse(sections.headerProperties().isEmpty());
        assertFalse(sections.textBody().isEmpty());
        assertTrue(sections.textBody().contains("ns0:fulfillmentOrder"));
    }

    @Test
    void parseCoTemplateExtractsProperties() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/CO.xml");
        Map<String, String> props = sections.headerProperties();

        assertTrue(props.containsKey("orderTypeCode"));
        assertTrue(props.containsKey("eventType"));
        assertTrue(props.containsKey("orderID"));
        assertTrue(props.containsKey("fillLocationNbr"));
        assertEquals("String:SHPRTFIL", props.get("eventType"));
    }

    @Test
    void parseJmsPropertiesTypesCorrectly() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/CO.xml");
        Map<String, JmsProperty> jmsProps = builder.parseJmsProperties(sections.headerProperties());

        JmsProperty orderType = jmsProps.get("orderTypeCode");
        assertEquals("string", orderType.type());
        assertEquals("Digital", orderType.value());

        JmsProperty orderId = jmsProps.get("orderID");
        assertEquals("long", orderId.type());
        assertTrue(orderId.isOverridable());

        JmsProperty replayFlag = jmsProps.get("replayFlag");
        assertEquals("boolean", replayFlag.type());
        assertEquals("false", replayFlag.value());

        JmsProperty fillLoc = jmsProps.get("fillLocationNbr");
        assertEquals("integer", fillLoc.type());
        assertTrue(fillLoc.isOverridable());
    }

    @Test
    void parseHafTemplateHasDifferentProperties() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/HAF.xml");
        Map<String, JmsProperty> jmsProps = builder.parseJmsProperties(sections.headerProperties());

        JmsProperty orderType = jmsProps.get("orderTypeCode");
        assertEquals("Movement", orderType.value());

        // HAF doesn't have subclientID or clientID
        assertFalse(jmsProps.containsKey("subclientID"));
    }

    @Test
    void parseJmsDestinationExtractsTopicName() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/CO.xml");
        Map<String, JmsProperty> jmsProps = builder.parseJmsProperties(sections.headerProperties());

        JmsProperty dest = jmsProps.get("JMSDestination");
        assertNotNull(dest);
        assertEquals("M.AIN.EOSEMS.ORDER.ORDEREVENTS.V1", dest.value());
    }

    @Test
    void parseCdpTemplate() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/CDP.xml");

        assertFalse(sections.headerProperties().isEmpty());
        assertFalse(sections.textBody().isEmpty());
        assertTrue(sections.textBody().contains("ns0:fulfillmentOrder"));
    }

    @Test
    void parseTruTemplate() throws IOException {
        TemplateSections sections = builder.parseTemplateFromClasspath("xml-templates/TRU.xml");

        assertFalse(sections.headerProperties().isEmpty());
        assertTrue(sections.textBody().contains("ns0:fulfillmentOrder"));
    }
}
