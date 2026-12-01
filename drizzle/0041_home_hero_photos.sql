UPDATE settings
SET value = jsonb_set(
  jsonb_set(value, '{hero,image}', to_jsonb('/images/editorial/home-materials-yard-desktop.webp'::text)),
  '{hero,mobileImage}',
  to_jsonb(COALESCE(NULLIF(value #>> '{hero,mobileImage}', ''), '/images/editorial/home-materials-yard-mobile.webp'))
),
updated_at = now()
WHERE key = 'storefront.home-content.v1'
  AND value #>> '{hero,image}' = '/images/editorial/construction-crane-v2.webp';
