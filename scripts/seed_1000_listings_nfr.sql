-- Seeding 1,000 PUBLISHED listings + PostGIS geography(Point, 4326) points
-- Target: isolated test database (homematch_it_nfr) ONLY - NEVER run on shared homematch_db

DO $$
DECLARE
    v_prop_id BIGINT;
    v_room_id BIGINT;
    v_listing_id BIGINT;
    i INT;
    v_lat DOUBLE PRECISION;
    v_lng DOUBLE PRECISION;
    v_ward_code VARCHAR(20);
BEGIN
    IF (SELECT count(*) FROM listings.listings WHERE slug LIKE 'nfr-perf-%') >= 1000 THEN
        RAISE NOTICE 'Dataset NFR 1000 listings already exists.';
        RETURN;
    END IF;

    SELECT code INTO v_ward_code
    FROM properties.administrative_wards
    WHERE province_code = '01'
    ORDER BY code
    LIMIT 1;

    FOR i IN 1..1000 LOOP
        -- Spread across ~20km grid centered at Hanoi (21.0285, 105.8542):
        -- first ~350 points fall inside 5km radius, remaining ~650 outside 5km
        v_lat := 21.0285 + (((i % 50) - 25) * 0.0045);
        v_lng := 105.8542 + (((i / 50) - 10) * 0.0045);

        INSERT INTO properties.properties (
            landlord_id, name, province_code, ward_code, address_detail, property_type, latitude, longitude
        )
        VALUES (
            201 + (i % 10),
            format('NFR Property %s', i),
            '01',
            v_ward_code,
            format('So %s Pho Hue, Ha Noi', i),
            'BOARDING_HOUSE',
            ROUND(v_lat::numeric, 6),
            ROUND(v_lng::numeric, 6)
        )
        RETURNING id INTO v_prop_id;

        INSERT INTO properties.rooms (
            property_id, room_number, floor, area_sqm, room_type, max_occupants, status
        )
        VALUES (
            v_prop_id,
            format('R-%s', i),
            1 + (i % 5),
            20 + (i % 25),
            CASE WHEN i % 2 = 0 THEN 'STUDIO' ELSE 'ONE_BEDROOM' END,
            2,
            'AVAILABLE'
        )
        RETURNING id INTO v_room_id;

        INSERT INTO listings.listings (
            room_id, landlord_id, title, slug, description, price, deposit_amount, min_lease_months, status, revision, published_at, expires_at
        )
        VALUES (
            v_room_id,
            201 + (i % 10),
            format('Phong NFR Benchmark %s Ha Noi', i),
            format('nfr-perf-%s', i),
            'Dataset hieu nang NFR-PERF-02 voi PostGIS GiST index',
            2500000 + ((i % 20) * 350000),
            2500000 + ((i % 20) * 350000),
            6,
            'PUBLISHED',
            1,
            NOW() - interval '1 day',
            NOW() + interval '60 days'
        )
        RETURNING id INTO v_listing_id;

        INSERT INTO listings.listing_locations (listing_id, coordinates)
        VALUES (
            v_listing_id,
            ST_SetSRID(ST_MakePoint(v_lng, v_lat), 4326)::geography
        );
    END LOOP;
END $$;

ANALYZE properties.properties;
ANALYZE properties.rooms;
ANALYZE listings.listings;
ANALYZE listings.listing_locations;
