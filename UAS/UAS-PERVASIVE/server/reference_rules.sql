-- ============================================================================
-- UAS-PERVASIVE — reference data: alarm rules (DESC bagian 5.1)
-- ============================================================================
-- Optional. Run AFTER schema.sql. Fills the six rules that alarms.rule_id refers to.
--
--   sqlite3 monitoring.db < schema.sql
--   sqlite3 monitoring.db < reference_rules.sql
--
-- Safe to run more than once: INSERT OR REPLACE keeps one row per rule_id.
-- ============================================================================

PRAGMA foreign_keys = ON;

INSERT OR REPLACE INTO alarm_rules (rule_id, name, parameter, condition_text, severity, min_duration_s) VALUES
    ('R-01', 'Bearing Warning',     'Temperature',          'T > 55.0 °C',                  'Warning',  3),
    ('R-02', 'Severe Overheating',  'Temperature',          'T > 70.0 °C',                  'Critical', 2),
    ('R-03', 'Minor Vibration',     'Vibration',            'V_RMS > 2.8 mm/s',             'Warning',  NULL),
    ('R-04', 'Severe Vibration',    'Vibration',            'V_RMS > 4.5 mm/s',             'Critical', NULL),
    ('R-05', 'Dry-Running',         'Current and pressure', 'I > 0.8 A AND P < 0.3 bar',    'Critical', NULL),
    ('R-06', 'Communication Loss',  'Connectivity',         'No packet for > 10 s',         'Offline',  NULL);
