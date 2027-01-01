declare const process: {
	env: Record<string, string | undefined>
	cwd(): string
}

interface ImportMeta {
	readonly main: boolean
}

declare module 'node:fs' {
	export function copyFileSync(source: string, destination: string): void
	export function cpSync(source: string, destination: string, options: { recursive: true; errorOnExist?: boolean; force?: boolean }): void
	export function existsSync(path: string): boolean
	export function mkdirSync(path: string, options?: { recursive?: boolean }): void
	export function mkdtempSync(prefix: string): string
	export function readFileSync(path: string, encoding: 'utf8'): string
	export function readdirSync(path: string, options?: { withFileTypes?: boolean }): { name: string; isDirectory(): boolean }[]
	export function renameSync(oldPath: string, newPath: string): void
	export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void
	export function statSync(path: string): { isDirectory(): boolean; isFile(): boolean }
	export function writeFileSync(path: string, data: string): void
}

declare module 'node:path' {
	export function join(...paths: string[]): string
}

declare module 'node:os' {
	export function tmpdir(): string
}

declare module 'bun:sqlite' {
	export class Database {
		constructor(path: string, options?: { create?: boolean; readonly?: boolean })
		exec(query: string): void
		close(): void
		query(query: string): {
			get(...values: unknown[]): unknown
			all(...values: unknown[]): unknown[]
			run(...values: unknown[]): unknown
		}
	}
}

declare module 'bun:test' {
	export function describe(name: string, callback: () => void): void
	export function test(name: string, callback: () => void | Promise<void>): void
	export function expect<T>(value: T): {
		toBe(expected: unknown): void
		toBeNull(): void
	}
}
