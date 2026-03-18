package com.macys.mst.orderintegration.jms;

/**
 * Thrown when publishing a JMS message to TIBCO EMS fails.
 *
 * <p>This is a runtime exception so that the failure remains non-fatal to the
 * order generation pipeline — callers catch it explicitly to decide whether
 * the result is a hard error or a degraded {@code generated} outcome.</p>
 */
public class JmsPublishException extends RuntimeException {

    public JmsPublishException(String orderId, Throwable cause) {
        super("JMS publish failed for order '" + orderId + "': " + cause.getMessage(), cause);
    }
}
