import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { createBackup } from './backup'

function createFakeDatabase(dataDir: string): void {
	mkdirSync(dataDir, { recursive: true })
	const db = new Database(join(dataDir, 'garage.sqlite'), { create: true })
	db.exec('CREATE TABLE sample (value TEXT NOT NULL)')
	db.query('INSERT INTO sample (value) VALUES (?)').run('dado fictício')
	db.close()
}

function backupNames(backupDir: string): string[] {
	return readdirSync(backupDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}T/.test(entry.name))
		.map((entry) => entry.name)
}

test('creates a SQLite and uploads backup that restores fictitious data', () => {
	const root = mkdtempSync(join(tmpdir(), 'my-garage-backup-'))
	const dataDir = join(root, 'data')
	const backupDir = join(root, 'backups')
	const restoreDir = join(root, 'restore')
	try {
		createFakeDatabase(dataDir)
		const uploadsDir = join(dataDir, 'uploads', '2026', '01')
		mkdirSync(uploadsDir, { recursive: true })
		writeFileSync(join(uploadsDir, 'nota.txt'), 'anexo fictício')

		const destination = createBackup(dataDir, backupDir)
		const backupDb = join(destination, 'garage.sqlite')
		expect(existsSync(backupDb)).toBe(true)
		expect(readFileSync(join(destination, 'uploads', '2026', '01', 'nota.txt'), 'utf8')).toBe('anexo fictício')

		mkdirSync(restoreDir, { recursive: true })
		const restoredDbPath = join(restoreDir, 'garage.sqlite')
		copyFileSync(backupDb, restoredDbPath)
		const restoredDb = new Database(restoredDbPath, { readonly: true })
		try {
			const row = restoredDb.query('SELECT value FROM sample').get() as { value: string }
			expect(row.value).toBe('dado fictício')
		} finally {
			restoredDb.close()
		}
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
})

test('keeps 30 backups and preserves old ones when making a backup fails', () => {
	const root = mkdtempSync(join(tmpdir(), 'my-garage-retention-'))
	const backupDir = join(root, 'backups')
	try {
		mkdirSync(backupDir, { recursive: true })
		for (let second = 0; second < 31; second++) {
			const name = `2020-01-01T00-00-${String(second).padStart(2, '0')}-000Z`
			mkdirSync(join(backupDir, name))
		}

		const dataDir = join(root, 'data')
		createFakeDatabase(dataDir)
		writeFileSync(join(dataDir, 'uploads'), 'not a directory')
		let failed = false
		try {
			createBackup(dataDir, backupDir)
		} catch {
			failed = true
		}
		expect(failed).toBe(true)
		expect(backupNames(backupDir).length).toBe(31)

		rmSync(join(dataDir, 'uploads'))
		createBackup(dataDir, backupDir)
		expect(backupNames(backupDir).length).toBe(30)
		expect(existsSync(join(backupDir, '2020-01-01T00-00-00-000Z'))).toBe(false)
	} finally {
		rmSync(root, { recursive: true, force: true })
	}
})
