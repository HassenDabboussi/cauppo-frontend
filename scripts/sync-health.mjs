import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDirectory = dirname(fileURLToPath(import.meta.url))
const projectRoot = join(currentDirectory, '..')
const packageJsonPath = join(projectRoot, 'package.json')
const healthPath = join(projectRoot, 'public', 'health')

const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'))

function toUtcSecondTimestamp(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

const healthPayload = JSON.stringify({
  status: 'ok',
  service: 'frontend',
  version: packageJson.version,
  checks: {},
  timestamp: toUtcSecondTimestamp(new Date()),
})

await writeFile(healthPath, `${healthPayload}\n`, 'utf8')
