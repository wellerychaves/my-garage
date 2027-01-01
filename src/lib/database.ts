import { Database } from 'bun:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Fueling } from './fuel'
import type { Maintenance } from './maintenance'
import { orderOpenPendingItems, validatePendingDescription, type PendingItem, type PendingPriority } from './pending'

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

type MaintenanceRow = {
	id: number
	date: string
	odometer_km: number
	description: string
	total_cost_cents: number
	workshop: string | null
	next_odometer_km: number | null
	next_date: string | null
	completed_by_id: number | null
}

function maintenanceFromRow(row: MaintenanceRow): Maintenance {
	return {
		id: row.id,
		date: row.date,
		odometerKm: row.odometer_km,
		description: row.description,
		totalCostCents: row.total_cost_cents,
		workshop: row.workshop,
		nextOdometerKm: row.next_odometer_km,
		nextDate: row.next_date,
		completedById: row.completed_by_id,
	}
}

export function listMaintenances(): Maintenance[] {
	return (db.query('SELECT * FROM maintenances ORDER BY date DESC, id DESC').all() as MaintenanceRow[]).map(maintenanceFromRow)
}

export function getMaintenance(id: number): Maintenance | null {
	const row = db.query('SELECT * FROM maintenances WHERE id = ?').get(id) as MaintenanceRow | null
	return row ? maintenanceFromRow(row) : null
}

export function currentOdometerKm(): number {
	const row = db.query(`SELECT MAX(odometer_km) AS odometer_km FROM (
		SELECT odometer_km FROM fuelings UNION ALL SELECT odometer_km FROM maintenances
	)`).get() as { odometer_km: number | null }
	return row.odometer_km ?? 0
}

export function saveMaintenance(
	maintenance: Omit<Maintenance, 'id' | 'completedById'>,
	id?: number,
	completesId?: number,
): string | null {
	if (completesId !== undefined) {
		const source = getMaintenance(completesId)
		if (!source || source.completedById !== null) return 'Este aviso já foi encerrado ou não existe.'
	}

	db.exec('BEGIN IMMEDIATE')
	try {
		let savedId = id
		if (id !== undefined) {
			db.query(`UPDATE maintenances SET date=?, odometer_km=?, description=?, total_cost_cents=?, workshop=?, next_odometer_km=?, next_date=? WHERE id=?`)
				.run(maintenance.date, maintenance.odometerKm, maintenance.description, maintenance.totalCostCents, maintenance.workshop, maintenance.nextOdometerKm, maintenance.nextDate, id)
		} else {
			const result = db.query(`INSERT INTO maintenances (date, odometer_km, description, total_cost_cents, workshop, next_odometer_km, next_date) VALUES (?, ?, ?, ?, ?, ?, ?)`)
				.run(maintenance.date, maintenance.odometerKm, maintenance.description, maintenance.totalCostCents, maintenance.workshop, maintenance.nextOdometerKm, maintenance.nextDate) as { lastInsertRowid: number | bigint }
			savedId = Number(result.lastInsertRowid)
		}

		if (completesId !== undefined && savedId !== undefined) {
			const result = db.query('UPDATE maintenances SET completed_by_id=? WHERE id=? AND completed_by_id IS NULL').run(savedId, completesId) as { changes: number }
			if (result.changes !== 1) throw new Error('maintenance_notice_already_closed')
		}
		db.exec('COMMIT')
		return null
	} catch (error) {
		db.exec('ROLLBACK')
		if (error instanceof Error && error.message === 'maintenance_notice_already_closed') return 'Este aviso já foi encerrado ou não existe.'
		throw error
	}
}

export function deleteMaintenance(id: number): void {
	db.query('DELETE FROM maintenances WHERE id = ?').run(id)
}

type PendingRow = {
	id: number
	description: string
	priority: PendingPriority
	completed: number
}

function pendingFromRow(row: PendingRow): PendingItem {
	return { id: row.id, description: row.description, priority: row.priority, completed: Boolean(row.completed) }
}

export function listPendingItems(completed: boolean): PendingItem[] {
	const items = (db.query('SELECT * FROM pending_items WHERE completed = ? ORDER BY id ASC').all(Number(completed)) as PendingRow[]).map(pendingFromRow)
	return completed ? items : orderOpenPendingItems(items)
}

export function getPendingItem(id: number): PendingItem | null {
	const row = db.query('SELECT * FROM pending_items WHERE id = ?').get(id) as PendingRow | null
	return row ? pendingFromRow(row) : null
}

export function savePendingItem(description: string, priority: PendingPriority, id?: number): string | null {
	const cleanDescription = description.trim()
	const error = validatePendingDescription(cleanDescription)
	if (error) return error
	if (id !== undefined) {
		db.query('UPDATE pending_items SET description = ?, priority = ? WHERE id = ?').run(cleanDescription, priority, id)
	} else {
		db.query('INSERT INTO pending_items (description, priority) VALUES (?, ?)').run(cleanDescription, priority)
	}
	return null
}

export function setPendingCompleted(id: number, completed: boolean): void {
	db.query('UPDATE pending_items SET completed = ? WHERE id = ?').run(Number(completed), id)
}

export function deletePendingItem(id: number): void {
	db.query('DELETE FROM pending_items WHERE id = ?').run(id)
}
