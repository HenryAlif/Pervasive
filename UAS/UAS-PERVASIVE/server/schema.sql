-- ============================================================================
-- UAS-PERVASIVE — SQLite schema
-- ============================================================================
-- Creates the tables that mirror server/db.json.
--
-- How to run (SQLite CLI):
--   sqlite3 monitoring.db < schema.sql
--
-- Safe to run more than once: every table uses IF NOT EXISTS, nothing is dropped.
-- This file is DDL only. It does not load any data.
--
-- Conventions
--   * Timestamps are TEXT in ISO 8601. Store them in UTC with a trailing "Z".
--     Demo data uses "+07:00" offsets; loaders must normalise to UTC before
--     inserting, because text sorting only works when every value uses the same
--     offset.
--   * JSON columns are TEXT checked with json_valid(). They hold display series
--     copied from the demo data (sparklines, trends, history). Real sensor
--     history belongs in the `telemetry` table.
--   * Booleans are INTEGER 0/1.
-- ============================================================================

-- IMPORTANT: foreign_keys is OFF by default and is a per-connection setting.
-- This line only affects the connection that runs this script. Every new sqlite3
-- session must turn it on again before inserting or deleting rows:
--   PRAGMA foreign_keys = ON;
PRAGMA foreign_keys = ON;

-- ----------------------------------------------------------------------------
-- Users (db.json: users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    technician_id TEXT PRIMARY KEY,
    password      TEXT NOT NULL,        -- scrypt hash: scrypt$N$r$p$salt$hash (server/auth.js). Never plain text.
    name          TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN (
                      'Plant Operator',
                      'Maintenance / Reliability Engineer',
                      'Management')),
    zone          TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- Settings (db.json: settings) — one row per key
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- Equipment (db.json: equipment)
-- `last_seen` is the sensor timestamp of the latest reading. The engine sets `connectivity`
-- from it (rule R-06): STALE when no reading has arrived for more than 10 s.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS equipment (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('Normal', 'Warning', 'Critical')),
    connectivity    TEXT NOT NULL DEFAULT 'ONLINE'
                        CHECK (connectivity IN ('ONLINE', 'OFFLINE', 'STALE')),
    last_seen       TEXT,                -- ISO 8601 UTC; NULL until telemetry exists
    metric          TEXT NOT NULL,       -- headline metric label shown on the card
    value           TEXT NOT NULL,       -- headline value as displayed (kept as text, as in db.json)
    unit            TEXT NOT NULL,
    graph           TEXT,                -- legacy SVG asset name
    alert           TEXT,                -- optional alert text on the card
    zone            TEXT,                -- detail.zone
    schema_name     TEXT,                -- detail.schema, e.g. 'pump'; NULL for others
    trend_unit      TEXT,                -- detail.trend.unit
    trend_threshold REAL,                -- detail.trend.threshold
    trend_json      TEXT CHECK (trend_json IS NULL OR json_valid(trend_json)),
    sparkline_json  TEXT CHECK (sparkline_json IS NULL OR json_valid(sparkline_json))
);

-- ----------------------------------------------------------------------------
-- Metrics (db.json: equipment[].detail.metrics)
-- A metric belongs to one equipment. Pump metrics have a `key` and a `source`;
-- the other equipment's metrics use only `label`.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS metrics (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    equipment_id    TEXT NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
    key             TEXT,                -- e.g. 'temperature' (pump only)
    label           TEXT NOT NULL,
    value           TEXT NOT NULL,
    unit            TEXT NOT NULL,
    graph           TEXT,
    source          TEXT CHECK (source IS NULL OR source IN ('PHYSICAL_SENSOR', 'SIMULATED')),
    sparkline_json  TEXT CHECK (sparkline_json IS NULL OR json_valid(sparkline_json)),
    history_json    TEXT CHECK (history_json IS NULL OR json_valid(history_json)),
    UNIQUE (equipment_id, label),
    UNIQUE (equipment_id, key)
);

-- Gauge zones for pump metrics (db.json: metrics[].zones).
CREATE TABLE IF NOT EXISTS metric_zones (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    metric_id   INTEGER NOT NULL REFERENCES metrics(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,        -- order within the gauge, 0-based
    from_value  REAL NOT NULL,
    to_value    REAL NOT NULL,
    level       TEXT NOT NULL CHECK (level IN ('normal', 'warning', 'critical')),
    CHECK (from_value < to_value),
    UNIQUE (metric_id, position)
);

-- ----------------------------------------------------------------------------
-- Alarm rules (DESC bagian 5.1, Alarm Decision Matrix)
-- Reference table so alarms.rule_id has something to point at.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alarm_rules (
    rule_id         TEXT PRIMARY KEY CHECK (rule_id IN ('R-01','R-02','R-03','R-04','R-05','R-06')),
    name            TEXT NOT NULL,
    parameter       TEXT NOT NULL,
    condition_text  TEXT NOT NULL,
    severity        TEXT NOT NULL CHECK (severity IN ('Warning', 'Critical', 'Offline')),
    min_duration_s  INTEGER              -- NULL when the rule has no duration in DESC
);

-- ----------------------------------------------------------------------------
-- Alarms (db.json: alarms)
-- machineName is not stored: join equipment.name instead.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alarms (
    id               TEXT PRIMARY KEY,
    ts               TEXT NOT NULL,      -- ISO 8601, UTC preferred
    equipment_id     TEXT NOT NULL REFERENCES equipment(id) ON DELETE RESTRICT,
    parameter        TEXT NOT NULL,
    value            TEXT NOT NULL,
    rule_id          TEXT REFERENCES alarm_rules(rule_id),   -- NULL for manually created alarms
    threshold        TEXT,
    severity         TEXT NOT NULL CHECK (severity IN ('Warning', 'Critical')),
    acknowledged     INTEGER NOT NULL DEFAULT 0 CHECK (acknowledged IN (0, 1)),
    ack_by           TEXT,
    ack_timestamp    TEXT,
    -- Who raised the alarm: the engine (a rule fired from a reading) or a person (manual entry).
    source           TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('engine', 'manual')),
    -- An unacknowledged alarm has no acknowledger; an acknowledged one must name who did it.
    CHECK (acknowledged = 1 OR (ack_by IS NULL AND ack_timestamp IS NULL)),
    CHECK (acknowledged = 0 OR ack_by IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_alarms_equipment_ts ON alarms (equipment_id, ts);
CREATE INDEX IF NOT EXISTS idx_alarms_open         ON alarms (acknowledged, ts);

-- ----------------------------------------------------------------------------
-- Telemetry (NOT in db.json)
-- Raw readings from the edge device. Empty until hardware is connected.
-- Sparklines and history series will be queried from here once it has data.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS telemetry (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    metric_id   INTEGER NOT NULL REFERENCES metrics(id) ON DELETE CASCADE,
    ts          TEXT NOT NULL,           -- ISO 8601 UTC
    value       REAL NOT NULL,
    source      TEXT NOT NULL CHECK (source IN ('PHYSICAL_SENSOR', 'SIMULATED'))
);

CREATE INDEX IF NOT EXISTS idx_telemetry_metric_ts ON telemetry (metric_id, ts);
