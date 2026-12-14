-- Faro PPU: esquema de referencia PostgreSQL 16+.
-- No es una migración de producción: falta integrar KMS, particiones, backups y roles de BD.
-- plate_ciphertext es cifrado de sobre en la aplicación; plate_token es HMAC para búsqueda exacta.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE organizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id),
    name text NOT NULL,
    timezone text NOT NULL DEFAULT 'America/Santiago',
    purpose text NOT NULL,
    legal_basis_ref text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (organization_id, id)
);

CREATE TABLE cameras (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    name text NOT NULL,
    direction text NOT NULL CHECK (direction IN ('entrada','salida','ambos')),
    adapter_type text NOT NULL CHECK (adapter_type IN ('onvif_t','onvif_m','onvif_s','rtsp','gateway','vendor')),
    model text,
    firmware text,
    credential_secret_ref text NOT NULL,
    stream_endpoint_ref text NOT NULL,
    roi_version integer NOT NULL DEFAULT 1,
    privacy_mask_version integer NOT NULL DEFAULT 1,
    status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','activa','degradada','caida','deshabilitada')),
    clock_offset_ms integer,
    last_seen_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE model_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id),
    component text NOT NULL CHECK (component IN ('vehicle_detector','plate_detector','ocr','calibration','format_rules')),
    version text NOT NULL,
    artifact_sha256 bytea CHECK (artifact_sha256 IS NULL OR octet_length(artifact_sha256) = 32),
    approved_at timestamptz,
    approved_by text,
    UNIQUE (organization_id, component, version),
    UNIQUE (organization_id, id)
);

CREATE TABLE passage_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    camera_id uuid NOT NULL,
    edge_event_id text NOT NULL,
    occurred_at timestamptz NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    direction text NOT NULL CHECK (direction IN ('entrada','salida','desconocida')),
    state text NOT NULL CHECK (state IN ('confirmado','requiere_revision','sin_lectura','descartado')),
    plate_ciphertext bytea,
    plate_token bytea CHECK (plate_token IS NULL OR octet_length(plate_token) = 32),
    token_key_version integer,
    plate_masked text,
    format_rule text,
    confidence numeric(5,4) CHECK (confidence BETWEEN 0 AND 1),
    quality_score numeric(5,4) CHECK (quality_score BETWEEN 0 AND 1),
    detector_version text NOT NULL,
    ocr_version text NOT NULL,
    camera_clock_offset_ms integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    FOREIGN KEY (organization_id, camera_id) REFERENCES cameras(organization_id, id),
    UNIQUE (organization_id, camera_id, edge_event_id),
    UNIQUE (organization_id, id)
);

CREATE TABLE observations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    observed_at timestamptz NOT NULL,
    frame_sequence bigint NOT NULL,
    raw_text_ciphertext bytea,
    candidates_ciphertext bytea,
    candidate_count smallint NOT NULL DEFAULT 0 CHECK (candidate_count BETWEEN 0 AND 3),
    plate_box jsonb,
    vehicle_box jsonb,
    blur_score numeric(5,4),
    exposure_score numeric(5,4),
    confidence numeric(5,4) CHECK (confidence BETWEEN 0 AND 1),
    FOREIGN KEY (organization_id, passage_id) REFERENCES passage_events(organization_id, id),
    UNIQUE (organization_id, passage_id, frame_sequence),
    UNIQUE (organization_id, id)
);

CREATE TABLE evidence_objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    kind text NOT NULL CHECK (kind IN ('plate_crop','vehicle_crop','short_clip')),
    object_key text NOT NULL,
    sha256 bytea NOT NULL CHECK (octet_length(sha256) = 32),
    encryption_key_ref text NOT NULL,
    captured_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    deleted_at timestamptz,
    FOREIGN KEY (organization_id, passage_id) REFERENCES passage_events(organization_id, id),
    UNIQUE (organization_id, object_key),
    UNIQUE (organization_id, id)
);

CREATE TABLE review_decisions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    actor_subject text NOT NULL,
    decision text NOT NULL CHECK (decision IN ('confirmar','corregir','descartar','escalar')),
    corrected_plate_ciphertext bytea,
    corrected_plate_token bytea CHECK (corrected_plate_token IS NULL OR octet_length(corrected_plate_token) = 32),
    reason text NOT NULL CHECK (length(reason) >= 8),
    decided_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (organization_id, passage_id) REFERENCES passage_events(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE watchlists (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    name text NOT NULL,
    purpose text NOT NULL,
    approved_by text NOT NULL,
    expires_at timestamptz NOT NULL,
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE watchlist_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    watchlist_id uuid NOT NULL,
    plate_ciphertext bytea NOT NULL,
    plate_token bytea NOT NULL CHECK (octet_length(plate_token) = 32),
    token_key_version integer NOT NULL,
    reason text NOT NULL,
    expires_at timestamptz NOT NULL,
    created_by text NOT NULL,
    FOREIGN KEY (organization_id, watchlist_id) REFERENCES watchlists(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE alerts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    watchlist_entry_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'pendiente' CHECK (state IN ('pendiente','confirmada','falsa','cerrada')),
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    decided_by text,
    FOREIGN KEY (organization_id, passage_id) REFERENCES passage_events(organization_id, id),
    FOREIGN KEY (organization_id, watchlist_entry_id) REFERENCES watchlist_entries(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE retention_policies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    data_class text NOT NULL CHECK (data_class IN ('unsaved_frame','evidence','passage','audit')),
    retention_days integer NOT NULL CHECK (retention_days BETWEEN 0 AND 3650),
    purpose text NOT NULL,
    approved_by text NOT NULL,
    effective_at timestamptz NOT NULL,
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    UNIQUE (organization_id, site_id, data_class, effective_at),
    UNIQUE (organization_id, id)
);

CREATE TABLE legal_holds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    passage_id uuid NOT NULL,
    case_ref text NOT NULL,
    reason text NOT NULL,
    requested_by text NOT NULL,
    approved_by text NOT NULL,
    expires_at timestamptz NOT NULL,
    released_at timestamptz,
    FOREIGN KEY (organization_id, passage_id) REFERENCES passage_events(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE export_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    requested_by text NOT NULL,
    approved_by text,
    case_ref text NOT NULL,
    reason text NOT NULL,
    state text NOT NULL DEFAULT 'pendiente' CHECK (state IN ('pendiente','aprobada','rechazada','expirada')),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz,
    manifest_sha256 bytea CHECK (manifest_sha256 IS NULL OR octet_length(manifest_sha256) = 32),
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE data_subject_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL,
    site_id uuid NOT NULL,
    case_ref text NOT NULL,
    request_type text NOT NULL CHECK (request_type IN ('acceso','rectificacion','supresion','oposicion','otro')),
    state text NOT NULL DEFAULT 'recibida' CHECK (state IN ('recibida','verificando','en_tramite','respondida','cerrada')),
    received_at timestamptz NOT NULL DEFAULT now(),
    due_at timestamptz,
    closed_at timestamptz,
    FOREIGN KEY (organization_id, site_id) REFERENCES sites(organization_id, id),
    UNIQUE (organization_id, id)
);

CREATE TABLE audit_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations(id),
    sequence_no bigint NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    actor_subject text NOT NULL,
    action text NOT NULL,
    resource_type text NOT NULL,
    resource_id text,
    purpose_ref text,
    outcome text NOT NULL CHECK (outcome IN ('permitido','denegado','error')),
    previous_hash bytea CHECK (previous_hash IS NULL OR octet_length(previous_hash) = 32),
    event_hash bytea NOT NULL CHECK (octet_length(event_hash) = 32),
    UNIQUE (organization_id, sequence_no),
    UNIQUE (organization_id, id)
);

CREATE INDEX passage_by_site_time ON passage_events (organization_id, site_id, occurred_at DESC);
CREATE INDEX passage_by_plate_token ON passage_events (organization_id, token_key_version, plate_token, occurred_at DESC) WHERE plate_token IS NOT NULL;
CREATE INDEX passage_review_queue ON passage_events (organization_id, state, occurred_at) WHERE state = 'requiere_revision';
CREATE INDEX evidence_expiry ON evidence_objects (expires_at) WHERE deleted_at IS NULL;
CREATE INDEX watchlist_match ON watchlist_entries (organization_id, token_key_version, plate_token, expires_at);
CREATE INDEX audit_by_time ON audit_events (organization_id, occurred_at DESC);

-- El servicio debe fijar app.organization_id por transacción y verificar el JWT antes.
-- Las migraciones y el proceso de retención usan roles diferentes del rol de aplicación.
DO $$
DECLARE table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'sites','cameras','model_versions','passage_events','observations',
        'evidence_objects','review_decisions','watchlists','watchlist_entries',
        'alerts','retention_policies','legal_holds','export_requests',
        'data_subject_requests','audit_events'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', table_name);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid) WITH CHECK (organization_id = nullif(current_setting(''app.organization_id'', true), '''')::uuid)',
            table_name
        );
    END LOOP;
END $$;

-- Pendiente para producción: particionar eventos, cadena hash serializada,
-- inmutabilidad externa, doble control de exportación y limpieza verificable.
