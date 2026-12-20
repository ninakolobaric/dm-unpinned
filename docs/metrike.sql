-- Metrike eksperimenta iz podataka koje aplikacija ionako trajno sprema.
-- Upiti samo čitaju i ne vraćaju imena ni emailove. Rade u PostgreSQL-u;
-- za H2 konzolu vrijedi ista sintaksa. Demo račune (ana, marko) ne koristiti u testiranju.

-- 1) Sudjelovanje po danu: aktivni korisnici / svi korisnici (X/N).
--    Susret dvoje korisnika broji se oboma, gost-sken samo vlasniku koda.
WITH participation AS (
    SELECT owner_user_id AS user_id, CAST(scanned_at AS DATE) AS dan FROM scan_logs
    UNION ALL
    SELECT scanner_user_id, CAST(scanned_at AS DATE) FROM scan_logs
    WHERE scanner_user_id IS NOT NULL
)
SELECT dan,
       COUNT(DISTINCT user_id) AS aktivni,
       (SELECT COUNT(*) FROM users) AS svi_korisnici,
       COUNT(*) AS pojedinacne_prijave
FROM participation
GROUP BY dan
ORDER BY dan;

-- 2) Nejednakost doprinosa: udio prijava koje dolaze od 20 % najaktivnijih korisnika.
WITH participation AS (
    SELECT owner_user_id AS user_id FROM scan_logs
    UNION ALL
    SELECT scanner_user_id FROM scan_logs WHERE scanner_user_id IS NOT NULL
),
per_user AS (
    SELECT u.id, COUNT(p.user_id) AS prijave
    FROM users u LEFT JOIN participation p ON p.user_id = u.id
    GROUP BY u.id
),
ranked AS (
    SELECT prijave,
           ROW_NUMBER() OVER (ORDER BY prijave DESC) AS rb,
           COUNT(*) OVER () AS n
    FROM per_user
)
SELECT SUM(CASE WHEN rb <= CEILING(n * 0.2) THEN prijave ELSE 0 END) AS prijave_top_20,
       SUM(prijave) AS sve_prijave
FROM ranked;

-- 3) Različiti sudionici s barem jednim susretom i oni aktivni u više dana.
WITH days AS (
    SELECT owner_user_id AS user_id, CAST(scanned_at AS DATE) AS dan FROM scan_logs
    UNION
    SELECT scanner_user_id, CAST(scanned_at AS DATE) FROM scan_logs
    WHERE scanner_user_id IS NOT NULL
),
per_user AS (SELECT user_id, COUNT(*) AS dana FROM days GROUP BY user_id)
SELECT COUNT(*) AS barem_jedan_susret,
       SUM(CASE WHEN dana >= 2 THEN 1 ELSE 0 END) AS aktivni_vise_dana
FROM per_user;

-- 4) NOVA METRIKA: omjer susreta dvoje korisnika i susreta s gostom, po danu.
SELECT CAST(scanned_at AS DATE) AS dan, scan_type, COUNT(*) AS susreti
FROM scan_logs
GROUP BY CAST(scanned_at AS DATE), scan_type
ORDER BY dan, scan_type;

-- 5) NOVA METRIKA: korištenje nagrada, odnosno kupnje i različiti kupci po danu.
SELECT CAST(purchased_at AS DATE) AS dan,
       COUNT(*) AS kupnje,
       COUNT(DISTINCT user_id) AS kupci
FROM user_decorations
GROUP BY CAST(purchased_at AS DATE)
ORDER BY dan;
