CREATE EXTENSION IF NOT EXISTS pgcrypto; -- habilita gen_random_uuid()

CREATE TABLE IF NOT EXISTS solicitudes (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titulo            VARCHAR(150) NOT NULL,
    area_solicitante  VARCHAR(100) NOT NULL,
    prioridad         SMALLINT NOT NULL CHECK (prioridad BETWEEN 1 AND 5),
    costo_estimado    NUMERIC(12, 2) NOT NULL CHECK (costo_estimado >= 0),
    estado            VARCHAR(20) NOT NULL DEFAULT 'registrada'
                        CHECK (estado IN ('registrada', 'en_proceso', 'completada', 'cancelada')),
    creado_en         TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mantiene actualizado_en sincronizado automáticamente en cada UPDATE.
CREATE OR REPLACE FUNCTION set_actualizado_en()
RETURNS TRIGGER AS $$
BEGIN
    NEW.actualizado_en = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_solicitudes_actualizado_en ON solicitudes;
CREATE TRIGGER trg_solicitudes_actualizado_en
    BEFORE UPDATE ON solicitudes
    FOR EACH ROW
    EXECUTE FUNCTION set_actualizado_en();

CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON solicitudes(estado);
