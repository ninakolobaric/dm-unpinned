-- ============================================================================
-- CAT MEETUP - POSTGRESQL SHEMA BAZE PODATAKA (za pgAdmin 4 i Deployment)
-- ============================================================================
-- Upute za pgAdmin 4:
-- 1. Otvori pgAdmin 4 -> Databases -> desni klik -> Create -> Database -> nazovi je: catmeetup
-- 2. Klikni na bazu 'catmeetup' -> otvori Query Tool (ikona munje / Alt+Shift+Q)
-- 3. Zalijepi ovu skriptu i pritisni Execute (F5).
--
-- Napomena: Ako je u Spring Bootu postavljeno spring.jpa.hibernate.ddl-auto=update,
-- Hibernate ce ove tablice napraviti i SAM pri pokretanju aplikacije.
-- Ovu skriptu koristis ako zelis rucno kreirati/provjeriti bazu ili predati SQL dokumentaciju.
-- ============================================================================

-- 1. Korisnici i njihov virtualni ljubimac + kolacici + QR token
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL    PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL UNIQUE,
    email           VARCHAR(120) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    google_subject  VARCHAR(255) UNIQUE,
    local_password_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    pet_name        VARCHAR(50)  NOT NULL DEFAULT 'Mica',
    cookies         INTEGER      NOT NULL DEFAULT 0 CHECK (cookies >= 0),
    qr_code_token   VARCHAR(64)  NOT NULL UNIQUE,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Aktivne sesije (Bearer tokeni za prijavu)
CREATE TABLE IF NOT EXISTS user_sessions (
    id              BIGSERIAL    PRIMARY KEY,
    token           VARCHAR(64)  NOT NULL UNIQUE,
    user_id         BIGINT       NOT NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at      TIMESTAMP    NOT NULL,
    CONSTRAINT fk_session_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Katalog dekoracija (namjestaj i ukrasi koji se kupuju kolacicima)
CREATE TABLE IF NOT EXISTS decorations (
    id              BIGSERIAL    PRIMARY KEY,
    code            VARCHAR(50)  NOT NULL UNIQUE,
    name            VARCHAR(100) NOT NULL,
    description     VARCHAR(255) NOT NULL,
    category        VARCHAR(50)  NOT NULL,
    price_cookies   INTEGER      NOT NULL CHECK (price_cookies >= 0),
    image_key       VARCHAR(100) NOT NULL,
    slot_position   VARCHAR(50)  NOT NULL
);

-- 4. Kupljene dekoracije po korisniku (veza N:M izmedju users i decorations)
CREATE TABLE IF NOT EXISTS user_decorations (
    id              BIGSERIAL    PRIMARY KEY,
    user_id         BIGINT       NOT NULL,
    decoration_id   BIGINT       NOT NULL,
    equipped        BOOLEAN      NOT NULL DEFAULT TRUE,
    purchased_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ud_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_ud_decoration
        FOREIGN KEY (decoration_id) REFERENCES decorations(id) ON DELETE CASCADE,
    CONSTRAINT uq_user_decoration
        UNIQUE (user_id, decoration_id)
);

-- 5. Zapisnik svih QR skeniranja (i gosti bez racuna i 1-na-1 registrirani korisnici)
CREATE TABLE IF NOT EXISTS scan_logs (
    id                      BIGSERIAL    PRIMARY KEY,
    owner_user_id           BIGINT       NOT NULL,
    scanner_user_id         BIGINT       NULL,
    guest_fingerprint       VARCHAR(128) NULL,
    scan_type               VARCHAR(30)  NOT NULL CHECK (scan_type IN ('GUEST', 'REGISTERED_1ON1')),
    owner_points_awarded    INTEGER      NOT NULL DEFAULT 0,
    scanner_points_awarded  INTEGER      NOT NULL DEFAULT 0,
    scanned_at              TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_scan_owner
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_scan_scanner
        FOREIGN KEY (scanner_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 6. Obavijesti za korisnike (nagrade za QR skeniranje, 1-na-1 druzenja, kupnje)
CREATE TABLE IF NOT EXISTS notifications (
    id              BIGSERIAL    PRIMARY KEY,
    user_id         BIGINT       NOT NULL,
    type            VARCHAR(40)  NOT NULL CHECK (type IN ('QR_SCANNED_OWNER', 'QR_SCANNED_SCANNER', 'PURCHASE')),
    message         VARCHAR(500) NOT NULL,
    points_delta    INTEGER      NOT NULL DEFAULT 0,
    is_read         BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indeksi za brze pretrazivanje
CREATE INDEX IF NOT EXISTS idx_users_qr_token       ON users(qr_code_token);
CREATE INDEX IF NOT EXISTS idx_sessions_token       ON user_sessions(token);
CREATE INDEX IF NOT EXISTS idx_scan_logs_owner_time ON scan_logs(owner_user_id, scanned_at);
CREATE INDEX IF NOT EXISTS idx_scan_logs_scanner    ON scan_logs(scanner_user_id, scanned_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(user_id, is_read);

-- Pocetni katalog dekoracija (sigurno za visestruko pokretanje zbog ON CONFLICT DO NOTHING)
INSERT INTO decorations (code, name, description, category, price_cookies, image_key, slot_position) VALUES
    ('MILK_BOWL',       'Zdjelica s mlijekom', 'Topla keramicka zdjelica za tvoju macku.',         'HRANA',     2,  'milk_bowl.png',       'FLOOR_LEFT'),
    ('YARN_BALL',       'Klupko vune',         'Sareno klupko za bezbriznu igru nakon druzenja.',  'IGRACKA',   3,  'yarn_ball.png',       'FLOOR_RIGHT'),
    ('POTTED_PLANT',    'Biljka u tegli',      'Zelena sobna biljka koja osvjezava prostor.',      'DEKOR',     4,  'potted_plant.png',    'RIGHT'),
    ('PAW_RUG',         'Tepih sa sapicama',   'Mekani tepih ispod macke.',                        'DEKOR',     4,  'paw_rug.png',         'FLOOR_CENTER'),
    ('SCRATCHING_POST', 'Grebalica',           'Visoka drvena grebalica za ostrenje kandzi.',      'NAMJESTAJ', 5,  'scratching_post.png', 'LEFT'),
    ('COZY_BED',        'Mekani krevetic',     'Udoban jastuk za popodnevno drijemanje.',          'NAMJESTAJ', 6,  'cozy_bed.png',        'CENTER_BACK'),
    ('WARM_LAMP',       'Podna lampa',         'Ugodno ambijentalno svjetlo za vecernju atmosferu.','DEKOR',    8,  'warm_lamp.png',       'WALL_LEFT'),
    ('CAT_ARMCHAIR',    'Kraljevska fotelja',  'Plisana fotelja za najvecu uzivanciju.',           'NAMJESTAJ', 10, 'cat_armchair.png',    'RIGHT_BACK')
ON CONFLICT (code) DO NOTHING;

-- 7. Kratkotrajni jednokratni QR kodovi i obostrana 1-na-1 potvrda (Opcija B)
CREATE TABLE IF NOT EXISTS qr_challenges (
    id                      BIGSERIAL    PRIMARY KEY,
    token                   VARCHAR(64)  NOT NULL UNIQUE,
    owner_user_id           BIGINT       NOT NULL,
    scanner_user_id         BIGINT       NULL,
    status                  VARCHAR(30)  NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'PENDING_OWNER', 'COMPLETED', 'REJECTED', 'EXPIRED')),
    created_at              TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at              TIMESTAMP    NOT NULL,
    confirm_expires_at      TIMESTAMP    NULL,
    completed_at            TIMESTAMP    NULL,
    owner_points_awarded    INTEGER      NOT NULL DEFAULT 0,
    scanner_points_awarded  INTEGER      NOT NULL DEFAULT 0,
    result_message          VARCHAR(500) NULL,
    CONSTRAINT fk_qrc_owner
        FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_qrc_scanner
        FOREIGN KEY (scanner_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_qr_challenges_token        ON qr_challenges(token);
CREATE INDEX IF NOT EXISTS idx_qr_challenges_owner_status ON qr_challenges(owner_user_id, status);
