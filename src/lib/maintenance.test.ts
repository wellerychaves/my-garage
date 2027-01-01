import { describe, expect, test } from 'bun:test'
import { calculateMaintenanceNotices, validateMaintenance, type Maintenance } from './maintenance'

const maintenance = (overrides: Partial<Maintenance> = {}): Maintenance => ({
	id: 1,
	date: '2026-01-01',
	odometerKm: 50_000,
	description: 'Troca de óleo',
	totalCostCents: 25_000,
	workshop: null,
	nextOdometerKm: 60_000,
	nextDate: '2026-12-01',
	completedById: null,
	...overrides,
})

describe('calculateMaintenanceNotices', () => {
	test('marca vencida quando passou da quilometragem ou da data', () => {
		const notices = calculateMaintenanceNotices([
			maintenance({ id: 1, nextOdometerKm: 59_999, nextDate: '2027-02-01' }),
			maintenance({ id: 2, nextOdometerKm: 70_000, nextDate: '2026-12-31' }),
		], 60_000, '2027-01-01')

		expect(notices[0]?.status).toBe('vencida')
		expect(notices[1]?.status).toBe('vencida')
	})

	test('marca em breve até 1.000 km ou 30 dias, inclusive', () => {
		const notices = calculateMaintenanceNotices([
			maintenance({ id: 1, nextOdometerKm: 61_000, nextDate: '2027-08-01' }),
			maintenance({ id: 2, nextOdometerKm: 70_000, nextDate: '2027-01-31' }),
		], 60_000, '2027-01-01')

		expect(notices[0]?.status).toBe('em breve')
		expect(notices[1]?.status).toBe('em breve')
	})

	test('mantém programada, ignora aviso concluído e registro sem próxima troca', () => {
		const notices = calculateMaintenanceNotices([
			maintenance({ id: 1, nextOdometerKm: 62_000, nextDate: '2027-03-01' }),
			maintenance({ id: 2, completedById: 5 }),
			maintenance({ id: 3, nextOdometerKm: null, nextDate: null }),
		], 60_000, '2027-01-01')

		expect(notices.length).toBe(1)
		expect(notices[0]?.status).toBe('programada')
	})
})

describe('validateMaintenance', () => {
	test('exige próxima quilometragem e data posteriores ao serviço', () => {
		const input = {
			date: '2027-01-01', odometerKm: 60_000, description: 'Troca de óleo', totalCostCents: 25_000,
			workshop: null, nextOdometerKm: 60_000, nextDate: '2027-01-01',
		}
		expect(validateMaintenance(input)).toBe('A próxima quilometragem precisa ser maior que a quilometragem do serviço.')
		expect(validateMaintenance({ ...input, nextOdometerKm: 61_000 })).toBe('A próxima data precisa ser posterior à data do serviço.')
	})

	test('limita os textos da descrição e da oficina', () => {
		const input = {
			date: '2027-01-01', odometerKm: 60_000, description: 'x'.repeat(301), totalCostCents: 25_000,
			workshop: null, nextOdometerKm: null, nextDate: null,
		}
		expect(validateMaintenance(input)).toBe('A descrição pode ter até 300 caracteres.')
		expect(validateMaintenance({ ...input, description: 'Troca de óleo', workshop: 'x'.repeat(201) })).toBe('O nome da oficina pode ter até 200 caracteres.')
	})
})
