-- Paste this into your Supabase SQL Editor to rapidly construct the required tables

CREATE TABLE entities (
    id TEXT PRIMARY KEY,
    type TEXT,
    risk_score FLOAT DEFAULT 0,
    balance FLOAT,
    opened_date TEXT
);

CREATE TABLE transactions (
    id TEXT PRIMARY KEY,
    source TEXT REFERENCES entities(id),
    target TEXT REFERENCES entities(id),
    amount FLOAT,
    timestamp BIGINT,
    is_suspicious BOOLEAN DEFAULT FALSE,
    typology TEXT
);

CREATE TABLE alerts (
    id TEXT PRIMARY KEY,
    severity TEXT,
    typology TEXT,
    source TEXT REFERENCES entities(id),
    target TEXT REFERENCES entities(id),
    amount FLOAT,
    description TEXT,
    cycle_id TEXT
);
