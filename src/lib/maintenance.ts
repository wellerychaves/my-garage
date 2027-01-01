import { isValidDate } from './fuel'

export type Maintenance = {
	id: number
	date: string
	odometerKm: number
	description: string
	totalCostCents: number
	workshop: string | null
	nextOdometerKm: number | null
	nextDate: string | null
	completedById: number | null
}

export type MaintenanceNotice = {
	maintenance: Maintenance
	status: 'vencida' | 'em breve' | 'programada'
}

export function parseOptionalPositiveInteger(value: FormDataEntryValue | null): number | null | undefined {
	if (value === null || value === '') return null
	if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined
	const result = Number(value)
	return Number.isSafeInteger(result) && result > 0 ? result : undefined
}

export function calculateMaintenanceNotices(
	maintenances: Maintenance[],
	currentOdometerKm: number,
	today: string,
): MaintenanceNotice[] {
	const todayTime = new Date(`${today}T00:00:00Z`).valueOf()
	return maintenances
		.filter((maintenance) => maintenance.completedById === null && (maintenance.nextOdometerKm !== null || maintenance.nextDate !== null))
		.map((maintenance) => {
			const kmRemaining = maintenance.nextOdometerKm === null ? null : maintenance.nextOdometerKm - currentOdometerKm
			const daysRemaining = maintenance.nextDate === null
				? null
				: (new Date(`${maintenance.nextDate}T00:00:00Z`).valueOf() - todayTime) / 86_400_000
			const overdue = (kmRemaining !== null && kmRemaining < 0) || (daysRemaining !== null && daysRemaining < 0)
			const soon = (kmRemaining !== null && kmRemaining <= 1000) || (daysRemaining !== null && daysRemaining <= 30)
			return { maintenance, status: overdue ? 'vencida' as const : soon ? 'em breve' as const : 'programada' as const }
		})
		.sort((a, b) => {
			const priority = { vencida: 0, 'em breve': 1, programada: 2 }
			return priority[a.status] - priority[b.status]
		})
}

export function validateMaintenance(input: Omit<Maintenance, 'id' | 'completedById'>): string | null {
	if (!isValidDate(input.date)) return 'Informe uma data válida.'
	if (!Number.isSafeInteger(input.odometerKm) || input.odometerKm <= 0) return 'Informe uma quilometragem inteira maior que zero.'
	if (!input.description.trim()) return 'Informe a descrição do serviço.'
	if (input.description.length > 300) return 'A descrição pode ter até 300 caracteres.'
	if (!Number.isSafeInteger(input.totalCostCents) || input.totalCostCents <= 0) return 'Informe um valor maior que zero, com até duas casas decimais.'
	if (input.workshop !== null && input.workshop.length > 200) return 'O nome da oficina pode ter até 200 caracteres.'
	if (input.nextOdometerKm !== null && (!Number.isSafeInteger(input.nextOdometerKm) || input.nextOdometerKm <= input.odometerKm)) {
		return 'A próxima quilometragem precisa ser maior que a quilometragem do serviço.'
	}
	if (input.nextDate !== null && (!isValidDate(input.nextDate) || input.nextDate <= input.date)) {
		return 'A próxima data precisa ser posterior à data do serviço.'
	}
	return null
}
