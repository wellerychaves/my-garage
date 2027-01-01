import { Database } from 'bun:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Fueling } from './fuel'

const dataDir = process.env.DATA_DIR ?? join(process.cwd(), 'data')
mkdirSync(dataDir, { recursive: true })
const db = new Database(join(dataDir, 'garage.sqlite'), { create: true })
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')

const version = (db.query('PRAGMA user_version').get() as { user_version: number }).user_version
if (version < 1) {
	db.exec(`BEGIN;
${readFileSync(join(process.cwd(), 'db/migrations/001_fuel.sql'), 'utf8')}
PRAGMA user_version = 1;
COMMIT;`)
}

type FuelingRow = {
	id: number
	date: string
	odometer_km: number
	fuel_type: 'comum' | 'aditivada'
	volume_ml: number
	total_cost_cents: number
	previous_missed: number
}

function fromRow(row: FuelingRow): Fueling {
	return {
		id: row.id,
		date: row.date,
		odometerKm: row.odometer_km,
		fuelType: row.fuel_type,
		volumeMl: row.volume_ml,
		totalCostCents: row.total_cost_cents,
		previousMissed: Boolean(row.previous_missed),
	}
}

export function listFuelings(): Fueling[] {
	return (db.query('SELECT * FROM fuelings ORDER BY date DESC, id DESC').all() as FuelingRow[]).map(fromRow)
}

export function getFueling(id: number): Fueling | null {
	const row = db.query('SELECT * FROM fuelings WHERE id = ?').get(id) as FuelingRow | null
	return row ? fromRow(row) : null
}

export function saveFueling(fueling: Omit<Fueling, 'id'>, id?: number): string | null {
	const conflict = db.query(`
		SELECT date, odometer_km FROM fuelings WHERE id != COALESCE(?, -1)
		AND ((date < ? AND odometer_km > ?) OR (date > ? AND odometer_km < ?)
		OR (date = ? AND odometer_km != ?)) LIMIT 1
	`).get(id ?? null, fueling.date, fueling.odometerKm, fueling.date, fueling.odometerKm, fueling.date, fueling.odometerKm)
	if (conflict) return 'A quilometragem precisa acompanhar a ordem das datas.'

	if (id) {
		db.query(`UPDATE fuelings SET date=?, odometer_km=?, fuel_type=?, volume_ml=?, total_cost_cents=?, previous_missed=? WHERE id=?`)
			.run(fueling.date, fueling.odometerKm, fueling.fuelType, fueling.volumeMl, fueling.totalCostCents, Number(fueling.previousMissed), id)
	} else {
		db.query(`INSERT INTO fuelings (date, odometer_km, fuel_type, volume_ml, total_cost_cents, previous_missed) VALUES (?, ?, ?, ?, ?, ?)`)
			.run(fueling.date, fueling.odometerKm, fueling.fuelType, fueling.volumeMl, fueling.totalCostCents, Number(fueling.previousMissed))
	}
	return null
}

export function deleteFueling(id: number): void {
	db.query('DELETE FROM fuelings WHERE id = ?').run(id)
}
