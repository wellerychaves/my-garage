import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { Database } from 'bun:sqlite'

const backupNamePattern = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z(?:-\d+)?$/

export function pruneBackups(backupDir: string, keep = 30): void {
	const names = readdirSync(backupDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && backupNamePattern.test(entry.name))
		.map((entry) => entry.name)
		.sort((a, b) => b.localeCompare(a))

	for (const name of names.slice(keep)) rmSync(join(backupDir, name), { recursive: true })
}

export function createBackup(
	dataDir = process.env.DATA_DIR ?? join(process.cwd(), 'data'),
	backupDir = process.env.BACKUP_DIR ?? join(process.cwd(), 'backups'),
): string {
	const sourcePath = join(dataDir, 'garage.sqlite')
	if (!existsSync(sourcePath) || !statSync(sourcePath).isFile()) throw new Error(`Banco não encontrado: ${sourcePath}`)

	mkdirSync(backupDir, { recursive: true })
	const stamp = new Date().toISOString().replace(/[:.]/g, '-')
	let name = stamp
	for (let suffix = 1; existsSync(join(backupDir, name)); suffix++) name = `${stamp}-${suffix}`

	const temporaryDir = mkdtempSync(join(backupDir, '.partial-'))
	const finalDir = join(backupDir, name)
	let published = false
	let db: Database | undefined

	try {
		db = new Database(sourcePath, { readonly: true })
		const backupPath = join(temporaryDir, 'garage.sqlite')
		db.query('VACUUM INTO ?').run(backupPath)

		const copiedDb = new Database(backupPath, { readonly: true })
		try {
			const check = copiedDb.query('PRAGMA integrity_check').get() as { integrity_check: string }
			if (check.integrity_check !== 'ok') throw new Error(`Cópia SQLite inválida: ${check.integrity_check}`)
		} finally {
			copiedDb.close()
		}

		const uploadsPath = join(dataDir, 'uploads')
		if (existsSync(uploadsPath)) {
			if (!statSync(uploadsPath).isDirectory()) throw new Error(`Uploads não é uma pasta: ${uploadsPath}`)
			cpSync(uploadsPath, join(temporaryDir, 'uploads'), { recursive: true, errorOnExist: true, force: false })
		}

		renameSync(temporaryDir, finalDir)
		published = true
		pruneBackups(backupDir)
		return finalDir
	} finally {
		db?.close()
		if (!published) rmSync(temporaryDir, { recursive: true, force: true })
	}
}

if (import.meta.main) {
	const destination = createBackup()
	console.log(`Backup concluído: ${destination}`)
}
