-- Customer confirmed 334 lb for UAHYBP48 and 563 lb for UAHYBP60.
UPDATE products
SET weight_kg = ROUND(334 * 0.45359237, 1), updated_at = CURRENT_TIMESTAMP
WHERE id = 'ss-10-uahybp48';
