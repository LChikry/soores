CREATE TABLE subjects (
                          subject_id   VARCHAR(26)  PRIMARY KEY,
                          subject_name VARCHAR(100) NOT NULL UNIQUE,
                          created_at   TIMESTAMPTZ  NOT NULL,
                          updated_at   TIMESTAMPTZ  NOT NULL
);