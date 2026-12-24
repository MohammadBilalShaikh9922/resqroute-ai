
-- ============================================================
-- ResQRoute AI
-- Yerawada / Nagar Road hospital reference data
-- Idempotent migration: safe to run more than once.
--
-- These are real-world hospital reference records.
-- They are NOT live emergency availability or bed-capacity data.
-- ============================================================

-- The current backend reads the specialties column.
-- Ensure it exists even if the original schema.sql did not include it.
ALTER TABLE public.hospitals
ADD COLUMN IF NOT EXISTS specialties TEXT[] NOT NULL
DEFAULT ARRAY['general']::TEXT[];

-- Sahyadri Super Speciality Hospital - Nagar Road
-- Official address: Near Hermes Heritage, Nagar Road,
-- Shastrinagar, Yerawada, Pune 411006.
-- Official central emergency/appointment number: +91 88888 22222.
INSERT INTO public.hospitals (
    name,
    address,
    phone,
    emergency_capacity,
    latitude,
    longitude,
    is_active,
    is_demo,
    specialties
)
SELECT
    'Sahyadri Super Speciality Hospital - Nagar Road',
    'Near Hermes Heritage, Nagar Road, Shastrinagar, Yerawada, Pune, Maharashtra 411006',
    '+91 88888 22222',
    0,
    18.5543086,
    73.8971383,
    TRUE,
    FALSE,
    ARRAY['general']::TEXT[]
WHERE NOT EXISTS (
    SELECT 1
    FROM public.hospitals
    WHERE LOWER(name) = LOWER(
        'Sahyadri Super Speciality Hospital - Nagar Road'
    )
);

-- Shree Hospital - Nagar Road
INSERT INTO public.hospitals (
    name,
    address,
    phone,
    emergency_capacity,
    latitude,
    longitude,
    is_active,
    is_demo,
    specialties
)
SELECT
    'Shree Hospital - Nagar Road',
    'Pune-Nagar Road, opposite Aga Khan Palace, Shastrinagar, Yerawada, Pune, Maharashtra 411006',
    '+91 98506 87685',
    0,
    18.5533588,
    73.8989792,
    TRUE,
    FALSE,
    ARRAY['general']::TEXT[]
WHERE NOT EXISTS (
    SELECT 1
    FROM public.hospitals
    WHERE LOWER(name) = LOWER('Shree Hospital - Nagar Road')
);

-- Vaibhav Hospital - Airport Road
INSERT INTO public.hospitals (
    name,
    address,
    phone,
    emergency_capacity,
    latitude,
    longitude,
    is_active,
    is_demo,
    specialties
)
SELECT
    'Vaibhav Hospital - Yerawada',
    'Airport Road, Janta Nagar, Yerawada, Pune, Maharashtra 411006',
    '+91 84466 50711',
    0,
    18.5490315,
    73.8887874,
    TRUE,
    FALSE,
    ARRAY['general']::TEXT[]
WHERE NOT EXISTS (
    SELECT 1
    FROM public.hospitals
    WHERE LOWER(name) = LOWER('Vaibhav Hospital - Yerawada')
);

-- Bharat Ratna Late Rajeev Gandhi Hospital
INSERT INTO public.hospitals (
    name,
    address,
    phone,
    emergency_capacity,
    latitude,
    longitude,
    is_active,
    is_demo,
    specialties
)
SELECT
    'Bharat Ratna Late Rajeev Gandhi Hospital',
    'Deccan College Road, Nawanagar, Salwe Nagar, Yerawada, Pune, Maharashtra 411006',
    '+91 70306 00100',
    0,
    18.5455762,
    73.8837641,
    TRUE,
    FALSE,
    ARRAY['general']::TEXT[]
WHERE NOT EXISTS (
    SELECT 1
    FROM public.hospitals
    WHERE LOWER(name) = LOWER(
        'Bharat Ratna Late Rajeev Gandhi Hospital'
    )
);

-- Verify inserted records.
SELECT
    name,
    address,
    phone,
    emergency_capacity,
    latitude,
    longitude,
    is_active,
    is_demo,
    specialties
FROM public.hospitals
WHERE name IN (
    'Sahyadri Super Speciality Hospital - Nagar Road',
    'Shree Hospital - Nagar Road',
    'Vaibhav Hospital - Yerawada',
    'Bharat Ratna Late Rajeev Gandhi Hospital'
)
ORDER BY name;
