package com.macys.mst.orderintegration.core;

import com.macys.mst.orderintegration.domain.OrderItem;
import com.macys.mst.orderintegration.domain.OrderRequest;
import com.macys.mst.orderintegration.domain.OrderType;
import org.springframework.stereotype.Component;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;
import java.io.StringReader;
import java.io.StringWriter;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;

/**
 * Replaces the original XMLPrep class.
 * Parses the $TextBody from the template XML, then applies DOM transformations
 * to inject orderId, address, items, dates, and routing attribute data.
 */
@Component
public class XmlTemplateEngine {

    private static final Logger log = Logger.getLogger(XmlTemplateEngine.class.getName());
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    // GAP-XML-1: lineItem expectedShipDate must include time component (yyyy-MM-dd-HH:mm)
    private static final DateTimeFormatter DATETIME_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd-HH:mm");

    /**
     * Generates the order XML body by transforming the template with order-specific data.
     * This is the main entry point, equivalent to XMLPrep.readxml().
     */
    public String generateOrderXml(String templateTextBody, OrderRequest request, String orderId, String fillLocationNbr) {
        String[] routeAttrParts = request.routeAttributeParts();
        String[] dateTimeStrings = computeDateTimeStrings(
                routeAttrParts[0], request.estArrivalDate(), request.expectedShipDate());

        try {
            DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
            DocumentBuilder db = dbf.newDocumentBuilder();

            // Strip XML comments from template body (matches original: replaceAll("<!--[\\s\\S]*?-->", ""))
            String cleanXml = templateTextBody.replaceAll("<!--[\\s\\S]*?-->", "");
            InputSource is = new InputSource(new StringReader(cleanXml));
            Document doc = db.parse(is);
            doc.getDocumentElement().normalize();

            NodeList root = doc.getElementsByTagName("ns0:fulfillmentOrder");
            NodeList allNodes = root.item(0).getChildNodes();

            // Extract top-level element children, same as original oldnodes map
            Map<String, Node> sectionNodes = new HashMap<>();
            for (int i = 0; i < allNodes.getLength(); i++) {
                Node node = allNodes.item(i);
                if (node.getNodeType() == Node.ELEMENT_NODE && node.getChildNodes().getLength() > 1) {
                    sectionNodes.put(node.getNodeName(), node);
                    root.item(0).removeChild(node);
                }
            }

            // Prepare each section and re-append in the order: header, shipment, lineItems
            Node orderHeader = prepOrderHeader(sectionNodes, orderId, request);
            root.item(0).appendChild(orderHeader);

            Node shipmentList = prepShipmentList(sectionNodes, request.orderType().getShipmentPrefix(),
                    orderId, request, dateTimeStrings, routeAttrParts, fillLocationNbr);
            root.item(0).appendChild(shipmentList);

            Node lineItemList = prepLineItemList(sectionNodes, request.items(), orderId,
                    dateTimeStrings, routeAttrParts, request);
            root.item(0).appendChild(lineItemList);

            // Serialize to string (omit XML declaration, matches original)
            TransformerFactory tf = TransformerFactory.newInstance();
            Transformer transformer = tf.newTransformer();
            transformer.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "yes");
            StringWriter writer = new StringWriter();
            transformer.transform(new DOMSource(doc), new StreamResult(writer));
            return writer.toString();

        } catch (Exception e) {
            log.severe("Error creating xml: " + e);
            throw new RuntimeException("Failed to generate order XML", e);
        }
    }

    private Node prepOrderHeader(Map<String, Node> sectionNodes, String orderId, OrderRequest request) {
        Element header = (Element) sectionNodes.get("ns0:orderHeader");
        OrderType type = request.orderType();

        if (type == OrderType.CO) {
            setElementText(header, "ns0:orderID", orderId);
            // GAP-XML-2: original never sets ns0:line1 in orderHeader — do not inject it
            if (request.address().hasCity()) {
                setElementText(header, "ns0:city", request.address().city());
            }
            if (request.address().hasState()) {
                setElementText(header, "ns0:state", request.address().state());
            }
            if (request.address().hasZipCode()) {
                setElementText(header, "ns0:zipCode", request.address().zipCode());
            }
        } else {
            // HAF, CDP, TRU: only set orderID
            setElementText(header, "ns0:orderID", orderId);
        }

        return header;
    }

    private Node prepShipmentList(Map<String, Node> sectionNodes, String prefix, String orderId,
                                   OrderRequest request, String[] dates, String[] routeAttr, String fillLocationNbr) {
        Element shipment = (Element) sectionNodes.get("ns0:shipmentList");
        OrderType type = request.orderType();

        if (type == OrderType.CO || type == OrderType.TRU) {
            setElementText(shipment, "ns0:orderID", orderId);
            setElementText(shipment, "ns0:fulfillmentNbr", prefix + orderId);

            if (!isBlank(routeAttr[1])) {
                setElementText(shipment, "ns0:fdIndicator", routeAttr[1]);
                setElementText(shipment, "ns0:addressType",
                        routeAttr[1].equals("R") ? "residence" : "commercial");
            }

            if (type == OrderType.CO) {
                if (!isBlank(routeAttr[2])) {
                    String poBoxVal = switch (routeAttr[2]) {
                        case "P" -> "POBOX";
                        case "A" -> "Military";
                        default -> "";
                    };
                    setElementText(shipment, "ns0:POBoxType", poBoxVal);
                }
                if (!isBlank(dates[3])) {
                    setElementText(shipment, "ns0:estArrivalDate", dates[3]);
                }
            }
        }

        if (type == OrderType.HAF || type == OrderType.CDP) {
            setElementText(shipment, "ns0:shipmentID", orderId);
        }

        if (type == OrderType.TRU && !isBlank(dates[4])) {
            setElementText(shipment, "ns0:estArrivalDate", dates[4]);
        }

        if (type == OrderType.HAF && !isBlank(dates[4])) {
            setElementText(shipment, "ns0:estArrivalDate", dates[3]);
        }

        if (type == OrderType.CDP) {
            if (!isBlank(dates[4])) {
                setElementText(shipment, "ns0:estArrivalDate", dates[3]);
            }
            setElementText(shipment, "ns0:addressType",
                    routeAttr[1].equals("R") ? "residence" : "commercial");
        }

        // Common address fields for all types
        // GAP-XML-3: original never sets ns0:line1 in shipmentList — do not inject it
        if (request.address().hasCity()) {
            setElementText(shipment, "ns0:city", request.address().city());
        }
        if (request.address().hasState()) {
            setElementText(shipment, "ns0:state", request.address().state());
        }
        if (request.address().hasZipCode()) {
            setElementText(shipment, "ns0:zipCode", request.address().zipCode());
        }

        if (!isBlank(dates[1])) {
            setElementText(shipment, "ns0:expectedShipDate", dates[1]);
        }

        if (!isBlank(routeAttr[0]) &&
                (routeAttr[0].equals("3") || routeAttr[0].equals("2") || routeAttr[0].equals("1"))) {
            setElementText(shipment, "ns0:deliveryType", routeAttr[0]);
        }

        if (!isBlank(fillLocationNbr)) {
            setElementText(shipment, "ns0:fillLocationNbr", fillLocationNbr);
        }

        return shipment;
    }

    private Node prepLineItemList(Map<String, Node> sectionNodes, List<OrderItem> items, String orderId,
                                   String[] dates, String[] routeAttr, OrderRequest request) {
        Node lineItemList = sectionNodes.get("ns0:lineItemList");
        NodeList children = lineItemList.getChildNodes();
        OrderType type = request.orderType();

        // Set deliveryType for CO and TRU (matches original)
        if ((type == OrderType.CO || type == OrderType.TRU) &&
                !isBlank(routeAttr[0]) &&
                (routeAttr[0].equals("3") || routeAttr[0].equals("2") || routeAttr[0].equals("1"))) {
            Element lineItemListEl = (Element) lineItemList;
            NodeList deliveryNodes = lineItemListEl.getElementsByTagName("ns0:deliveryType");
            if (deliveryNodes.getLength() > 0) {
                deliveryNodes.item(0).setTextContent(routeAttr[0]);
            }
        }

        // Find and clone the template lineItem, then remove all lineItem nodes
        Node templateLineItem = null;
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (node.getNodeName().equals("ns0:lineItem")) {
                templateLineItem = node.cloneNode(true);
                lineItemList.removeChild(node);
                break;
            }
        }

        // Remove remaining element children
        for (int i = 0; i < children.getLength(); i++) {
            Node node = children.item(i);
            if (node != null && node.getNodeType() == Node.ELEMENT_NODE) {
                lineItemList.removeChild(node);
            }
        }

        if (templateLineItem == null) {
            throw new IllegalStateException("No ns0:lineItem template found in lineItemList");
        }

        // Clone and populate for each item
        for (int i = 0; i < items.size(); i++) {
            OrderItem item = items.get(i);
            Node lineItemClone = templateLineItem.cloneNode(true);
            NodeList lineItemChildren = lineItemClone.getChildNodes();

            // Find ns0:lineItemType within the cloned lineItem
            Node lineItemType = null;
            for (int j = 0; j < lineItemChildren.getLength(); j++) {
                if (lineItemChildren.item(j).getNodeName().equals("ns0:lineItemType")) {
                    lineItemType = lineItemChildren.item(j);
                    break;
                }
            }

            if (lineItemType != null) {
                NodeList typeChildren = lineItemType.getChildNodes();
                for (int j = 0; j < typeChildren.getLength(); j++) {
                    Node child = typeChildren.item(j);
                    switch (child.getNodeName()) {
                        case "ns0:lineID" -> child.setTextContent(String.valueOf(i + 1));
                        case "ns0:upc" -> child.setTextContent(item.upc());
                        case "ns0:quantity" -> child.setTextContent(String.valueOf(item.quantity()));
                        case "ns0:orderID" -> child.setTextContent(orderId);
                        case "ns0:expectedShipDate" -> {
                            if (!isBlank(dates[0])) {
                                child.setTextContent(dates[0]);
                            }
                        }
                        case "ns0:shipmentID" -> {
                            if (type == OrderType.HAF || type == OrderType.CDP) {
                                child.setTextContent(orderId);
                            }
                        }
                    }
                }
            }

            lineItemList.appendChild(lineItemClone);
        }

        return lineItemList;
    }

    /**
     * Computes date/time strings matching the original XMLPrep.getCurrentDateTimeStrings().
     * [0] = current datetime (yyyy-MM-dd-HH:mm), used for lineItem expectedShipDate
     * [1] = expectedShipDate (from CSV or current date yyyy-MM-dd)
     * [3] = estArrivalDate with timezone suffix "-04:00"
     * [4] = estArrivalDate without suffix
     *
     * GAP-XML-1: result[0] now uses "yyyy-MM-dd-HH:mm" format (includes time component).
     * GAP-XML-4: estArrivalDate calculation always starts from now(), not from expectedShipDate.
     */
    public static String[] computeDateTimeStrings(String deliveryType, String estArrivalDate, String expectedShipDate) {
        String[] result = new String[5];

        if (isBlank(deliveryType) ||
                (!deliveryType.equals("3") && !deliveryType.equals("2") && !deliveryType.equals("1"))) {
            deliveryType = "3";
        }

        // GAP-XML-1: must use LocalDateTime for time component in result[0]
        LocalDateTime nowDateTime = LocalDateTime.now();
        LocalDate nowDate = nowDateTime.toLocalDate();

        // result[0]: current datetime with time — used in lineItem ns0:expectedShipDate
        result[0] = nowDateTime.format(DATETIME_FMT);
        // result[1]: date only — used in shipmentList ns0:expectedShipDate (may be overridden by CSV value)
        result[1] = nowDate.format(DATE_FMT);

        if (!isBlank(expectedShipDate)) {
            result[1] = expectedShipDate;
        }

        // GAP-XML-4: arrival date calculation ALWAYS starts from now(), not from expectedShipDate
        LocalDate baseForArrival = nowDate;

        int deliveryDays = switch (deliveryType) {
            case "1" -> 1;
            case "2" -> 2;
            default -> 7;
        };

        LocalDate estimated = skipWeekends(baseForArrival, deliveryDays);
        result[3] = estimated.format(DATE_FMT) + "-04:00";
        if (!isBlank(estArrivalDate)) {
            result[3] = estArrivalDate + "-04:00";
        }

        result[4] = estimated.format(DATE_FMT);
        if (!isBlank(estArrivalDate)) {
            result[4] = estArrivalDate;
        }

        return result;
    }

    private static LocalDate skipWeekends(LocalDate date, int businessDays) {
        LocalDate result = date;
        int added = 0;
        while (added < businessDays) {
            result = result.plusDays(1);
            if (result.getDayOfWeek() != DayOfWeek.SATURDAY && result.getDayOfWeek() != DayOfWeek.SUNDAY) {
                added++;
            }
        }
        return result;
    }

    private void setElementText(Element parent, String tagName, String value) {
        NodeList nodes = parent.getElementsByTagName(tagName);
        if (nodes.getLength() > 0) {
            nodes.item(0).setTextContent(value);
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isEmpty();
    }
}
