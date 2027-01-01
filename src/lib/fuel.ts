export type FuelType = 'comum' | 'aditivada'

export type Fueling = {
	id: number
	date: string
	odometerKm: number
	fuelType: FuelType
	volumeMl: number
	totalCostCents: number
	previousMissed: boolean
}

export function isFuelType(value: FormDataEntryValue | null): value is FuelType {
	return value === 'comum' || value === 'aditivada'
}

export type FuelSummary = {
	averageKmPerLiter: number
	costPerKmCents: number
	distanceKm: number
	volumeMl: number
	preliminary: boolean
}

export const TANK_CAPACITY_LITERS = 46
export const MAX_FUELING_VOLUME_ML = 50_000
const PRELIMINARY_VOLUME_ML = TANK_CAPACITY_LITERS * 10 * 1000

const litersFormatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

export function formatLiters(volumeMl: number): string {
	return `${litersFormatter.format(volumeMl / 1000)} L`
}

export function calculateFuelSummary(fuelings: Fueling[]): FuelSummary | null {
	const ordered = [...fuelings].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
	let first: Fueling | null = null
	let last: Fueling | null = null
	let recordCount = 0
	let segmentVolumeMl = 0
	let segmentCostCents = 0
	let distanceKm = 0
	let volumeMl = 0
	let totalCostCents = 0

	const includeSegment = () => {
		if (!first || !last || recordCount < 2) return
		const segmentDistance = last.odometerKm - first.odometerKm
		if (segmentDistance <= 0 || segmentVolumeMl <= 0) return
		distanceKm += segmentDistance
		volumeMl += segmentVolumeMl
		totalCostCents += segmentCostCents
	}

	for (const fueling of ordered) {
		if (fueling.previousMissed) {
			includeSegment()
			first = fueling
			last = fueling
			recordCount = 1
			segmentVolumeMl = 0
			segmentCostCents = 0
		} else if (!first) {
			first = fueling
			last = fueling
			recordCount = 1
		} else {
			last = fueling
			recordCount++
			segmentVolumeMl += fueling.volumeMl
			segmentCostCents += fueling.totalCostCents
		}
	}

	includeSegment()
	if (distanceKm <= 0 || volumeMl <= 0) return null
	return {
		averageKmPerLiter: (distanceKm * 1000) / volumeMl,
		costPerKmCents: totalCostCents / distanceKm,
		distanceKm,
		volumeMl,
		preliminary: volumeMl < PRELIMINARY_VOLUME_ML,
	}
}

export function parsePositiveDecimal(value: FormDataEntryValue | null, scale: number): number | null {
	if (typeof value !== 'string' || !/^\d+(?:[.,]\d{1,3})?$/.test(value.trim())) return null
	const [whole, fraction = ''] = value.trim().replace(',', '.').split('.')
	const precision = Math.log10(scale)
	if (!Number.isInteger(precision) || fraction.length > precision) return null
	const result = Number(whole) * scale + Number(fraction.padEnd(precision, '0') || 0)
	return Number.isSafeInteger(result) && result > 0 ? result : null
}

export function deriveVolumeMl(totalCostCents: number, pricePerLiterCents: number): number | null {
	if (!Number.isSafeInteger(totalCostCents) || totalCostCents <= 0) return null
	if (!Number.isSafeInteger(pricePerLiterCents) || pricePerLiterCents <= 0) return null
	const volumeMl = Math.round((totalCostCents / pricePerLiterCents) * 1000)
	return Number.isSafeInteger(volumeMl) && volumeMl > 0 ? volumeMl : null
}

export function calculatePricePerLiterCents(totalCostCents: number, volumeMl: number): number | null {
	if (!Number.isSafeInteger(totalCostCents) || totalCostCents <= 0) return null
	if (!Number.isSafeInteger(volumeMl) || volumeMl <= 0) return null
	const price = Math.round((totalCostCents / volumeMl) * 1000)
	return Number.isSafeInteger(price) && price > 0 ? price : null
}

export function isValidDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
	const date = new Date(`${value}T00:00:00Z`)
	return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}
