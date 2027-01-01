export type PendingPriority = 'urgente' | 'normal' | 'sem_pressa'

export type PendingItem = {
	id: number
	description: string
	priority: PendingPriority
	completed: boolean
}

const priorityOrder: Record<PendingPriority, number> = {
	urgente: 0,
	normal: 1,
	sem_pressa: 2,
}

export function isPendingPriority(value: FormDataEntryValue | null): value is PendingPriority {
	return value === 'urgente' || value === 'normal' || value === 'sem_pressa'
}

export function validatePendingDescription(description: string): string | null {
	if (!description.trim()) return 'Informe o texto da pendência.'
	if (description.trim().length > 300) return 'O texto pode ter até 300 caracteres.'
	return null
}

export function orderOpenPendingItems(items: PendingItem[]): PendingItem[] {
	return items
		.filter((item) => !item.completed)
		.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority] || a.id - b.id)
}
