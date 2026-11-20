-- Catalog module: subjects. The base list lives here (Release 2: subjects are created by administrators only, so
-- every environment needs the starting set). Same ids as the old dev seed, so existing dev data still points at them.
CREATE TABLE subjects (
    subject_id   VARCHAR(26)  PRIMARY KEY, -- a ULID is always 26 characters
    subject_name VARCHAR(100) NOT NULL UNIQUE,
    created_at   TIMESTAMPTZ  NOT NULL,
    updated_at   TIMESTAMPTZ  NOT NULL
);

INSERT INTO subjects (subject_id, subject_name, created_at, updated_at) VALUES
    ('01M0WCN9G00SKHS01HFYHV2YCX', 'Computer Science', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WCQ4307TRMCT2JAYYXCG7V', 'Programming', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WCRYP0QJ4J7E61X4WJ8NPY', 'Web Development', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WCTS90QPEATF1DDMD3T7X7', 'Mathematics', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WCWKW02S0RQ7946KJ6BRAG', 'Machine Learning', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WCYEF010H6R0RHK6BJN139', 'Physics', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WD09206ZW1FZ39B83T1JKE', 'Software Architecture', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WD23N0K8ER2QQPT4XRZAGR', 'Databases', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WD3Y806BKRZBE1MR3CP3XK', 'Finance & Economics', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00'),
    ('01M0WD5RV0PE5ACQPKH6VMT3XH', 'Learning Skills', '2026-08-25T12:00:00+00:00', '2026-08-25T12:00:00+00:00');
