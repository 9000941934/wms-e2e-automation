# Module: Picking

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

TBD — expected: `WAVED → PICKED`

---

## Assertion Strategy

TBD

---

## Data Consumed

- `waveId` from Waving (or `orderId` for direct lookup)

## Data Produced

- `pickTaskId` → consumed by Packing

---

## Order Type Variants

TBD

---

## Edge Cases

TBD

---

## Prerequisites

- Order must be in WAVED status
