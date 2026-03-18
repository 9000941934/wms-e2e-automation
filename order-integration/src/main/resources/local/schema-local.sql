-- =============================================================================
-- schema-local.sql
-- H2 in-memory schema for local development and integration testing.
--
-- H2 Oracle compatibility mode is required so that:
--   - DUAL is available (DbConnectionManager.testConnection uses SELECT 1 FROM DUAL)
--   - ROWNUM is supported (WmsOrderRepository.findAllocatableItems uses ROWNUM <= ?)
--   - VARCHAR2, NUMBER column types are accepted
--   - CAST(x AS NUMBER) is accepted
--
-- Tables reflect the exact column names referenced by application SQL. No extra
-- columns are added. All tables are idempotent: dropped and recreated on each
-- application startup in local/test mode.
--
-- Application classes that reference each table are noted per section.
-- =============================================================================

SET MODE Oracle;

-- -----------------------------------------------------------------------------
-- Table: orders
--
-- Referenced by: WmsOrderRepository.isOrderPresent()
--   SQL: SELECT 1 FROM orders WHERE tc_order_id = ?
--
-- Stores the composite WMS order identifier (shipment prefix + numeric ID).
-- Examples of tc_order_id values:
--   "F100000001"  — CO order  (prefix "F",  9-digit ID)
--   "FH10000001"  — HAF order (prefix "FH", 8-digit ID)
--   "FD10000001"  — CDP order (prefix "FD", 8-digit ID)
--   "FO10000001"  — TRU order (prefix "FO", 8-digit ID)
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS orders;
CREATE TABLE orders (
    tc_order_id VARCHAR2(20) NOT NULL,
    CONSTRAINT pk_orders PRIMARY KEY (tc_order_id)
);

-- -----------------------------------------------------------------------------
-- Table: wm_inventory
--
-- Referenced by: WmsOrderRepository.findAllocatableItems()
--   SQL (excerpt):
--     SELECT inv.item_id, cbo.ITEM_NAME, inv.ON_HAND_QTY
--     FROM wm_inventory inv
--     JOIN item_wms wms ON inv.item_id = wms.item_id
--     JOIN item_cbo cbo ON inv.item_id = cbo.item_id
--     WHERE CAST(inv.ON_HAND_QTY AS NUMBER) > 0
--       AND inv.ALLOCATABLE = 'Y'
--       AND inv.LOCN_CLASS = 'A'
--       AND wms.PROD_LINE = ?
--       AND ROWNUM <= ?
--
-- ON_HAND_QTY is stored as VARCHAR2 to match the CAST(... AS NUMBER) pattern
-- used in the production Oracle query (WMS stores this as a string column).
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS wm_inventory;
CREATE TABLE wm_inventory (
    item_id      VARCHAR2(50)  NOT NULL,
    ON_HAND_QTY  VARCHAR2(20)  NOT NULL,
    ALLOCATABLE  VARCHAR2(1)   NOT NULL,
    LOCN_CLASS   VARCHAR2(10)  NOT NULL,
    CONSTRAINT pk_wm_inventory PRIMARY KEY (item_id)
);

-- -----------------------------------------------------------------------------
-- Table: item_wms
--
-- Referenced by: WmsOrderRepository.findAllocatableItems()
--   JOIN: item_wms wms ON inv.item_id = wms.item_id
--   WHERE: wms.PROD_LINE = ?
--
-- Holds WMS-side item metadata. PROD_LINE is the product line code used to
-- filter which items are relevant for a given order.
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS item_wms;
CREATE TABLE item_wms (
    item_id   VARCHAR2(50)  NOT NULL,
    PROD_LINE VARCHAR2(50)  NOT NULL,
    CONSTRAINT pk_item_wms PRIMARY KEY (item_id)
);

-- -----------------------------------------------------------------------------
-- Table: item_cbo
--
-- Referenced by: WmsOrderRepository.findAllocatableItems()
--   JOIN: item_cbo cbo ON inv.item_id = cbo.item_id
--   SELECT: cbo.ITEM_NAME
--
-- Holds CBO-side item metadata. ITEM_NAME carries the UPC mapped to
-- WmsInventoryItem.upc in the domain object.
-- -----------------------------------------------------------------------------
DROP TABLE IF EXISTS item_cbo;
CREATE TABLE item_cbo (
    item_id   VARCHAR2(50)   NOT NULL,
    ITEM_NAME VARCHAR2(100)  NOT NULL,
    CONSTRAINT pk_item_cbo PRIMARY KEY (item_id)
);
