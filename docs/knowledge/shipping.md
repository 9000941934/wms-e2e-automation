# Module: Shipping

> **Status**: TBD — to be documented when module work begins

---

## System

WMS Web Application (External) — URL TBD per environment

---

## Screens & Locators

TBD

---

## UI Flow

TBD

---

## Status Transitions

TBD — expected: `PACKED → SHIPPED`

---

## Assertion Strategy

TBD

---

## Data Consumed

- `packConfirmationId` from Packing (or `orderId` for direct lookup)

## Data Produced

- `shipmentId` — final shipment identifier
- `trackingNbr` — carrier tracking number

---

## Order Type Variants

TBD

---

## Edge Cases

TBD

---

## Prerequisites

- Order must be in PACKED status
