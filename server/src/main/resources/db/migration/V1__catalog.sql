CREATE TABLE subjects (
                          subject_id   VARCHAR(26)  PRIMARY KEY,-- Ulid ID is allways 26 characters
                          subject_name VARCHAR(100) NOT NULL UNIQUE,
                          created_at   TIMESTAMPTZ  NOT NULL,
                          updated_at   TIMESTAMPTZ  NOT NULL
);