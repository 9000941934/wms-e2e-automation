-- =============================================================================
-- data-local.sql
-- Seed data for H2 local development environment.
--
-- PROD_LINE values (HFG, JEWELRY) are taken from WmsOrderRepositoryTest.
-- UPC values are 13-digit numeric strings matching the ao.jar CSV format.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Pre-existing orders for dedup testing
-- WmsOrderRepository.isOrderPresent() should return true for these IDs.
-- -----------------------------------------------------------------------------
INSERT INTO orders (tc_order_id) VALUES ('F100000001');   -- CO order
INSERT INTO orders (tc_order_id) VALUES ('FH10000001');   -- HAF order
INSERT INTO orders (tc_order_id) VALUES ('FD10000001');   -- CDP order

-- -----------------------------------------------------------------------------
-- Product line: HFG — 8 items
--   6 allocatable (ALLOCATABLE='Y', LOCN_CLASS='A', qty > 0)
--   1 non-allocatable (ALLOCATABLE='N') — tests that filter branch
--   1 zero-stock (ON_HAND_QTY='0') — tests CAST(... AS NUMBER) > 0 filter
-- -----------------------------------------------------------------------------

-- Allocatable HFG items
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-001', '25',  'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-002', '10',  'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-003', '50',  'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-004', '3',   'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-005', '100', 'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-006', '15',  'Y', 'A');

-- Non-allocatable HFG item (should be filtered out)
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-007', '20',  'N', 'A');

-- Zero-stock HFG item (should be filtered out by CAST check)
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('HFG-008', '0',   'Y', 'A');

INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-001', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-002', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-003', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-004', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-005', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-006', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-007', 'HFG');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('HFG-008', 'HFG');

INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-001', '1941454066401');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-002', '1941454066402');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-003', '1941454066403');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-004', '1941454066404');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-005', '1941454066405');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-006', '1941454066406');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-007', '1941454066407');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('HFG-008', '1941454066408');

-- -----------------------------------------------------------------------------
-- Product line: JEWELRY — 4 items
--   3 allocatable
--   1 with LOCN_CLASS='B' — tests location class filter (distinct from ALLOCATABLE='N')
-- -----------------------------------------------------------------------------

INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('JWL-001', '12',  'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('JWL-002', '8',   'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('JWL-003', '30',  'Y', 'A');
INSERT INTO wm_inventory (item_id, ON_HAND_QTY, ALLOCATABLE, LOCN_CLASS) VALUES ('JWL-004', '5',   'Y', 'B');  -- wrong LOCN_CLASS, filtered out

INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('JWL-001', 'JEWELRY');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('JWL-002', 'JEWELRY');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('JWL-003', 'JEWELRY');
INSERT INTO item_wms (item_id, PROD_LINE) VALUES ('JWL-004', 'JEWELRY');

INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('JWL-001', '8901234567890');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('JWL-002', '8901234567891');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('JWL-003', '8901234567892');
INSERT INTO item_cbo (item_id, ITEM_NAME) VALUES ('JWL-004', '8901234567893');
