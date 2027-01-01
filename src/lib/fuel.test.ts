import { describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
	calculateFuelSummary,
	calculatePricePerLiterCents,
	deriveVolumeMl,
	formatLiters,
	isFuelType,
	isValidDate,
	MAX_FUELING_VOLUME_ML,
	parsePositiveDecimal,
	TANK_CAPACITY_LITERS,
	type Fueling,
} from './fuel'

const fueling = (id: number, odometerKm: number, volumeMl: number, totalCostCents: number, previousMissed = false): Fueling => ({
	id,
	date: `2026-01-${String(id).padStart(2, '0')}`,
	odometerKm,
	fuelType: id % 2 === 0 ? 'aditivada' : 'comum',
	volumeMl,
	totalCostCents,
	previousMissed,
})

describe('calculateFuelSummary', () => {
	test('excludes the first record liters and cost in a continuous segment', () => {
		const summary = calculateFuelSummary([
			fueling(1, 1000, 9000, 9000),
			fueling(2, 1500, 40000, 60000),
		])

		expect(summary?.averageKmPerLiter).toBe(12.5)
		expect(summary?.costPerKmCents).toBe(120)
		expect(summary?.distanceKm).toBe(500)
		expect(summary?.volumeMl).toBe(40000)
	})

	test('combines only continuous segments around forgotten records', () => {
		const summary = calculateFuelSummary([
			fueling(1, 1000, 10000, 10000),
			fueling(2, 1100, 20000, 4000),
			fueling(3, 2000, 30000, 60000, true),
			fueling(4, 2200, 25000, 5000),
			fueling(5, 4000, 50000, 10000, true),
			fueling(6, 4500, 15000, 3000),
		])

		expect(summary?.distanceKm).toBe(800)
		expect(summary?.volumeMl).toBe(60000)
		expect(summary?.costPerKmCents).toBe(15)
		expect(summary?.averageKmPerLiter).toBe((800 * 1000) / 60000)
	})

	test('ignores one-record segments and returns no summary if none qualify', () => {
		const summary = calculateFuelSummary([fueling(1, 1000, 10000, 1000), fueling(2, 2000, 20000, 2000, true)])
		expect(summary).toBeNull()
	})

	test('marks the metrics preliminary until 460 liters have contributed', () => {
		const belowThreshold = Array.from({ length: 10 }, (_, index) => fueling(index + 1, 1000 + index * 100, index === 0 ? 1000 : 46000, 5000))
		const atThreshold = Array.from({ length: 11 }, (_, index) => fueling(index + 1, 1000 + index * 100, index === 0 ? 1000 : 46000, 5000))
		expect(calculateFuelSummary(belowThreshold)?.preliminary).toBe(true)
		expect(calculateFuelSummary(atThreshold)?.preliminary).toBe(false)
	})
})

test('uses exact milliliters, three-place pt-BR display, and integer-based price per liter', () => {
	expect(parsePositiveDecimal('4.870', 1000)).toBe(4870)
	expect(parsePositiveDecimal('4,870', 1000)).toBe(4870)
	expect(parsePositiveDecimal('12.3456', 1000)).toBeNull()
	expect(formatLiters(4870)).toBe('4,870 L')
	expect(calculatePricePerLiterCents(4000, 4870)).toBe(821)
})

test('validates positive decimals, dates, and fueling constants', () => {
	expect(parsePositiveDecimal('12,34', 100)).toBe(1234)
	expect(parsePositiveDecimal('0', 100)).toBeNull()
	expect(isValidDate('2024-02-29')).toBe(true)
	expect(isValidDate('2025-02-29')).toBe(false)
	expect(TANK_CAPACITY_LITERS).toBe(46)
	expect(MAX_FUELING_VOLUME_ML).toBe(50000)
	expect(deriveVolumeMl(10000, 625)).toBe(16000)
	expect(isFuelType('comum')).toBe(true)
	expect(isFuelType('aditivada')).toBe(true)
	expect(isFuelType('premium')).toBe(false)
	expect(isFuelType(null)).toBe(false)
})

test('initial schema rejects volumes above 50 liters and has no full tank field', () => {
	const db = new Database(':memory:')
	try {
		db.exec(readFileSync(join(process.cwd(), 'db/migrations/001_fuel.sql'), 'utf8'))
		const columns = db.query('PRAGMA table_info(fuelings)').all() as { name: string }[]
		expect(columns.some((column) => column.name === 'full_tank')).toBe(false)
		expect(columns.some((column) => column.name === 'fuel_type')).toBe(true)

		let rejected = false
		try {
			db.query('INSERT INTO fuelings (date, odometer_km, fuel_type, volume_ml, total_cost_cents) VALUES (?, ?, ?, ?, ?)')
				.run('2026-01-01', 1000, 'comum', 50001, 10000)
		} catch {
			rejected = true
		}
		expect(rejected).toBe(true)

		rejected = false
		try {
			db.query('INSERT INTO fuelings (date, odometer_km, fuel_type, volume_ml, total_cost_cents) VALUES (?, ?, ?, ?, ?)')
				.run('2026-01-01', 1000, 'premium', 1000, 10000)
		} catch {
			rejected = true
		}
		expect(rejected).toBe(true)
	} finally {
		db.close()
	}
})
