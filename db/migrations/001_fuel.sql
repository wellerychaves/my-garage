CREATE TABLE fuelings (
	id INTEGER PRIMARY KEY,
	date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	odometer_km INTEGER NOT NULL CHECK (odometer_km > 0),
	fuel_type TEXT NOT NULL CHECK (fuel_type IN ('comum', 'aditivada')),
	volume_ml INTEGER NOT NULL CHECK (volume_ml > 0 AND volume_ml <= 50000),
	total_cost_cents INTEGER NOT NULL CHECK (total_cost_cents > 0),
	previous_missed INTEGER NOT NULL DEFAULT 0 CHECK (previous_missed IN (0, 1))
) STRICT;

CREATE INDEX fuelings_by_date ON fuelings (date DESC, id DESC);

CREATE TABLE maintenances (
	id INTEGER PRIMARY KEY,
	date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	odometer_km INTEGER NOT NULL CHECK (odometer_km > 0),
	description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 300),
	total_cost_cents INTEGER NOT NULL CHECK (total_cost_cents > 0),
	workshop TEXT CHECK (workshop IS NULL OR length(workshop) <= 200),
	next_odometer_km INTEGER CHECK (next_odometer_km IS NULL OR next_odometer_km > odometer_km),
	next_date TEXT CHECK (next_date IS NULL OR (next_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND next_date > date)),
	completed_by_id INTEGER UNIQUE REFERENCES maintenances(id) ON DELETE SET NULL
) STRICT;

CREATE INDEX maintenances_by_date ON maintenances (date DESC, id DESC);

CREATE TABLE pending_items (
	id INTEGER PRIMARY KEY,
	description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 300),
	priority TEXT NOT NULL CHECK (priority IN ('urgente', 'normal', 'sem_pressa')),
	completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
) STRICT;

CREATE INDEX pending_items_by_completion ON pending_items (completed, id);
