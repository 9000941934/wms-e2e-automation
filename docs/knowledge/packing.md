# Module: Packing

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

TBD — expected: `PICKED → PACKED`

---

## Assertion Strategy

TBD

---

## Data Consumed

- `pickTaskId` from Picking (or `orderId` for direct lookup)

## Data Produced

- `packConfirmationId` → consumed by Shipping
- Label data (printed during pack confirmation)

---

## Order Type Variants

TBD

---

## Edge Cases

TBD

---

## Prerequisites

- Order must be in PICKED status
