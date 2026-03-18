package com.macys.mst.orderintegration.core;

import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Replaces the original HeaderPrep class.
 * Parses the XML template file which has three sections: $Header, $Properties, $TextBody.
 * Extracts JMS properties with their types for message header configuration.
 */
@Component
public class JmsHeaderBuilder {

    /**
     * Parsed template sections from a template XML file.
     * headerProperties: combined $Header and $Properties key=value lines
     * textBody: the XML payload after $TextBody:
     */
    public record TemplateSections(
            Map<String, String> headerProperties,
            String textBody
    ) {}

    /**
     * A typed JMS property value parsed from the $Properties section.
     * e.g., "orderTypeCode=String:Digital" → JmsProperty("orderTypeCode", "String", "Digital")
     */
    public record JmsProperty(String key, String type, String value) {

        public boolean isOverridable() {
            return key.equals("orderID") || key.equals("fillLocationNbr");
        }
    }

    /**
     * Reads and parses a template file into its sections.
     * Matches the original HeaderPrep.readHeader() logic.
     */
    public TemplateSections parseTemplate(Path templatePath) throws IOException {
        try (BufferedReader reader = Files.newBufferedReader(templatePath)) {
            return parseTemplate(reader);
        }
    }

    public TemplateSections parseTemplateFromClasspath(String resourcePath) throws IOException {
        try (InputStream is = getClass().getClassLoader().getResourceAsStream(resourcePath);
             BufferedReader reader = new BufferedReader(new InputStreamReader(is))) {
            return parseTemplate(reader);
        }
    }

    private TemplateSections parseTemplate(BufferedReader reader) throws IOException {
        Map<String, String> rawSections = new LinkedHashMap<>();
        String currentKey = "";

        String line;
        while ((line = reader.readLine()) != null) {
            if (line.startsWith("$")) {
                // Parse section marker: $Header:, $Properties:, $TextBody:
                String sectionName = line.split("\\$")[1].split(":")[0].toLowerCase();
                if (sectionName.equals("header") || sectionName.equals("properties")) {
                    currentKey = "header";
                } else {
                    currentKey = sectionName;
                }

                // For $TextBody, the content starts after the colon on the same line
                if (sectionName.equals("textbody")) {
                    int colonIdx = line.indexOf(':');
                    if (colonIdx >= 0 && colonIdx < line.length() - 1) {
                        String remainder = line.substring(colonIdx + 1);
                        rawSections.put(currentKey, remainder);
                    }
                }
                continue;
            }

            if (line.length() <= 2) {
                continue;
            }

            if (rawSections.containsKey(currentKey) && rawSections.get(currentKey) != null) {
                rawSections.put(currentKey, rawSections.get(currentKey) + "\n" + line);
            } else {
                rawSections.put(currentKey, line);
            }
        }

        Map<String, String> headerProps = new LinkedHashMap<>();
        String headerRaw = rawSections.getOrDefault("header", "");
        for (String propLine : headerRaw.split("\n")) {
            if (!propLine.isEmpty()) {
                int eqIdx = propLine.indexOf('=');
                if (eqIdx > 0) {
                    headerProps.put(propLine.substring(0, eqIdx), propLine.substring(eqIdx + 1));
                }
            }
        }

        return new TemplateSections(headerProps, rawSections.getOrDefault("textbody", ""));
    }

    /**
     * Parses typed JMS properties from the $Properties section.
     * Format: key=Type:value (e.g., "orderID=Long:892957166")
     * Standard JMS headers (JMSTimestamp, JMSDestination, etc.) are returned as String type.
     */
    public Map<String, JmsProperty> parseJmsProperties(Map<String, String> headerProperties) {
        Map<String, JmsProperty> jmsProps = new LinkedHashMap<>();

        for (Map.Entry<String, String> entry : headerProperties.entrySet()) {
            String key = entry.getKey();
            String rawValue = entry.getValue();

            // Standard JMS headers don't have Type: prefix
            if (key.startsWith("JMS") && !key.equals("JMSXDeliveryCount")) {
                // Handle JMSDestination: "Topic[...]" → extract topic name
                if (key.equals("JMSDestination")) {
                    String topicName = rawValue;
                    if (rawValue.contains("[") && rawValue.contains("]")) {
                        topicName = rawValue.split("\\[")[1].split("]")[0];
                    }
                    jmsProps.put(key, new JmsProperty(key, "string", topicName));
                } else {
                    jmsProps.put(key, new JmsProperty(key, "string", rawValue));
                }
                continue;
            }

            // Typed properties: "Type:value"
            String[] typeParts = rawValue.split(":", 2);
            if (typeParts.length == 2) {
                jmsProps.put(key, new JmsProperty(key, typeParts[0].toLowerCase(), typeParts[1]));
            } else {
                jmsProps.put(key, new JmsProperty(key, "string", rawValue));
            }
        }

        return jmsProps;
    }
}
