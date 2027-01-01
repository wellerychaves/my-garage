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
