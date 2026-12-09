-- SQL Benchmark Script for TC-PERF-02-B (NFR-PERF-02)
-- Kiểm tra kiểu dữ liệu PostGIS, định nghĩa GiST Index và Query Plan thực tế.
-- Lưu ý: Không bắt buộc Planner chọn Index Scan khi bảng có số lượng bản ghi nhỏ.

-- 1. Xác minh kiểu geography(Point,4326) và GiST index trên listings.listing_locations
SELECT n.nspname AS schema_name,
       c.relname AS table_name,
       a.attname AS column_name,
       format_type(a.atttypid, a.atttypmod) AS postgis_type
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'listings'
  AND c.relname = 'listing_locations'
  AND a.attname = 'coordinates'
  AND NOT a.attisdropped;

SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'listings'
  AND tablename = 'listing_locations';

SELECT count(*) AS total_listing_locations FROM listings.listing_locations;

-- 2. EXPLAIN (ANALYZE, BUFFERS) cho truy vấn bán kính ST_DWithin (SearchPublic / SearchMapPins)
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, l.room_id, l.title, l.price,
       ST_Distance(loc.coordinates, ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::geography) AS distance_meters
FROM listings.listings l
JOIN listings.listing_locations loc ON l.id = loc.listing_id
WHERE l.deleted_at IS NULL
  AND l.status = 'PUBLISHED'
  AND (l.expires_at IS NULL OR l.expires_at > now())
  AND loc.coordinates IS NOT NULL
  AND ST_DWithin(loc.coordinates, ST_SetSRID(ST_MakePoint(105.8542, 21.0285), 4326)::geography, 5000)
ORDER BY distance_meters ASC, l.id DESC
LIMIT 20;

-- 3. EXPLAIN (ANALYZE, BUFFERS) cho truy vấn Bounding Box của ApplyBoundingBox (coordinates::geometry)
EXPLAIN (ANALYZE, BUFFERS)
SELECT l.id, l.room_id, l.title, l.price
FROM listings.listings l
JOIN listings.listing_locations loc ON l.id = loc.listing_id
WHERE l.deleted_at IS NULL
  AND l.status = 'PUBLISHED'
  AND (l.expires_at IS NULL OR l.expires_at > now())
  AND loc.coordinates IS NOT NULL
  AND ST_Y(loc.coordinates::geometry) BETWEEN 20.99 AND 21.06
  AND ST_X(loc.coordinates::geometry) BETWEEN 105.80 AND 105.90
ORDER BY l.published_at DESC NULLS LAST, l.id DESC
LIMIT 201;
