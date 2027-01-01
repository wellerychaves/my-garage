import { describe, expect, test } from 'bun:test'
import { orderOpenPendingItems, validatePendingDescription, type PendingItem } from './pending'

const item = (id: number, priority: PendingItem['priority'], completed = false): PendingItem => ({
	id,
	description: `Pendência ${id}`,
	priority,
	completed,
})

describe('orderOpenPendingItems', () => {
	test('ordena por prioridade e depois do mais antigo ao mais recente', () => {
		const ordered = orderOpenPendingItems([
			item(4, 'normal'), item(3, 'urgente'), item(1, 'sem_pressa'), item(2, 'normal'), item(5, 'urgente', true),
		])

		expect(ordered.map(({ id }) => id).join(',')).toBe('3,2,4,1')
	})
})

describe('validatePendingDescription', () => {
	test('recusa texto vazio e texto acima do limite', () => {
		expect(validatePendingDescription('  ')).toBe('Informe o texto da pendência.')
		expect(validatePendingDescription('x'.repeat(301))).toBe('O texto pode ter até 300 caracteres.')
		expect(validatePendingDescription('Verificar freios')).toBeNull()
	})
})
