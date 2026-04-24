// @vitest-environment node

import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it } from 'vitest'

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const frontendRoot = resolve(currentDir, '..', '..')
const repoRoot = resolve(frontendRoot, '..')
const sprintPlanPath = resolve(
  repoRoot,
  'project_management',
  'sprints',
  'sprint_12b',
  'sprint_12b.md',
)
const taskFilePath = resolve(
  repoRoot,
  'project_management',
  'sprints',
  'sprint_12b',
  'sprint_12b_task_3.md',
)
const envReadmePath = resolve(repoRoot, 'envs', 'README.md')
const docsSetupPath = resolve(repoRoot, 'docs', 'setup.md')
const makefilePath = resolve(repoRoot, 'Makefile')
const vscodeTasksPath = resolve(repoRoot, '.vscode', 'tasks.json')
const proofArtifactPath = resolve(repoRoot, 'tmp-sprint12b-task-3-1-proof.json')
const commandTimeoutMs = 30_000

type CheckResult = {
  name: string
  ok: boolean
  details: string
}

function readText(filePath: string) {
  return readFileSync(filePath, 'utf8')
}

function addCheck(results: CheckResult[], name: string, ok: boolean, details: string) {
  results.push({ name, ok, details })
}

function runDevelopmentPs() {
  return spawnSync(
    'docker',
    ['compose', '--env-file', 'envs/.env.development', 'ps', '--status', 'running', '--services'],
    {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: commandTimeoutMs,
    },
  )
}

describe('Sprint 12b Task 3.1 serialized regression lane', () => {
  it(
    'fails closed when the repo-root gate no longer preserves development parity -> isolated-test regression -> development restore',
    () => {
      const sprintPlan = readText(sprintPlanPath)
      const taskFile = readText(taskFilePath)
      const envReadme = readText(envReadmePath)
      const docsSetup = readText(docsSetupPath)
      const makefile = readText(makefilePath)
      const vscodeTasks = readText(vscodeTasksPath)
      const checks: CheckResult[] = []
      const blockers: string[] = []

      const sprintOrderOk =
        sprintPlan.includes('Task 1 runs on `development` only') &&
        sprintPlan.includes('Task 3 is the dedicated integration task for this sprint.') &&
        sprintPlan.includes('Task 4 may begin only after Task 3 finishes cleanly')
      addCheck(
        checks,
        'Sprint plan still preserves Task 1 parity -> Task 3 regression -> Task 4 restore order',
        sprintOrderOk,
        sprintOrderOk
          ? 'Sprint 12b plan still encodes the serialized order across Task 1, Task 3, and Task 4.'
          : 'Sprint 12b plan no longer makes the serialized task order explicit.',
      )
      if (!sprintOrderOk) {
        blockers.push(
          'project_management/sprints/sprint_12b/sprint_12b.md no longer preserves the serialized Task 1 -> Task 3 -> Task 4 order.',
        )
      }

      const taskObjectiveOk =
        taskFile.includes(
          'development parity -> isolated-test regression -> development restore',
        ) &&
        taskFile.includes('no development stack remains active before the regression gate starts')
      addCheck(
        checks,
        'Task 3.1 objective still requires the serialized proof order and an inactive development lane',
        taskObjectiveOk,
        taskObjectiveOk
          ? 'Task 3.1 still states the expected serialized order and development-off precondition.'
          : 'Task 3.1 objective text no longer matches the serialized-lane contract.',
      )
      if (!taskObjectiveOk) {
        blockers.push(
          'project_management/sprints/sprint_12b/sprint_12b_task_3.md no longer states the required serialized order or development-off gate for subtask 3.1.',
        )
      }

      const runbooksRetainSerializedOrder =
        !envReadme.includes('one active repo-root lane') &&
        !docsSetup.includes(
          'replaces the earlier serialized development-to-isolated-test-to-development proof order with one active repo-root lane',
        )
      addCheck(
        checks,
        'Repo-root runbooks do not collapse the regression lane into isolated-test-only execution text',
        runbooksRetainSerializedOrder,
        runbooksRetainSerializedOrder
          ? 'envs/README.md and docs/setup.md still preserve the wider serialized proof contract.'
          : 'At least one repo-root runbook now describes the earlier serialized order as replaced by a one-lane isolated-test model.',
      )
      if (!runbooksRetainSerializedOrder) {
        blockers.push(
          'envs/README.md or docs/setup.md currently collapses the proof contract to a one-lane isolated-test model instead of preserving development parity -> isolated-test regression -> development restore.',
        )
      }

      const makefileHasReleaseGuard =
        makefile.includes('release-development-occupancy') &&
        makefile.includes('guard-development-env') &&
        makefile.includes('guard-isolated-test-env')
      addCheck(
        checks,
        'Makefile still exposes explicit release-development and isolated-test guard surfaces',
        makefileHasReleaseGuard,
        makefileHasReleaseGuard
          ? 'Makefile still requires explicit development release plus isolated-test provenance guards.'
          : 'Makefile lost one of the explicit development release or isolated-test guard surfaces.',
      )
      if (!makefileHasReleaseGuard) {
        blockers.push(
          'Makefile no longer exposes the expected release-development and isolated-test guard surfaces for the serialized lane.',
        )
      }

      const vscodeTasksKeepReleaseSurface =
        vscodeTasks.includes('compose:release:development') &&
        vscodeTasks.includes('compose:up:isolated-test') &&
        !vscodeTasks.includes('compose:up:development')
      addCheck(
        checks,
        'VS Code task surface keeps development release explicit and isolated-test as the only active compose-up lane',
        vscodeTasksKeepReleaseSurface,
        vscodeTasksKeepReleaseSurface
          ? 'VS Code task surface still matches the serialized lane boundary: release development, then use isolated-test tasks.'
          : 'VS Code task surface drifted away from the approved release-development plus isolated-test-only active-lane boundary.',
      )
      if (!vscodeTasksKeepReleaseSurface) {
        blockers.push(
          '.vscode/tasks.json no longer reflects the explicit release-development plus isolated-test active-lane task surface.',
        )
      }

      const developmentPs = runDevelopmentPs()
      const developmentPsStdout = developmentPs.stdout?.trim() ?? ''
      const developmentPsStderr = developmentPs.stderr?.trim() ?? ''
      const developmentStackInactive =
        !developmentPs.error && developmentPs.status === 0 && developmentPsStdout.length === 0

      addCheck(
        checks,
        'Development stack has no running services before the regression gate starts',
        developmentStackInactive,
        developmentStackInactive
          ? 'docker compose --env-file envs/.env.development ps --status running --services returned no running services.'
          : [
              `docker compose exit=${developmentPs.status ?? 'null'}`,
              developmentPsStdout ? `stdout=${developmentPsStdout}` : null,
              developmentPsStderr ? `stderr=${developmentPsStderr}` : null,
              developmentPs.error ? `error=${developmentPs.error.message}` : null,
            ]
              .filter(Boolean)
              .join(' | '),
      )
      if (!developmentStackInactive) {
        blockers.push(
          'The development stack still appears active, or the occupancy check could not prove it inactive before the regression gate started.',
        )
      }

      writeFileSync(
        proofArtifactPath,
        `${JSON.stringify(
          {
            kind: 'sprint-12b-task-3-1-red-proof',
            status: blockers.length === 0 ? 'ready-for-green' : 'blocked',
            checkedAt: new Date().toISOString(),
            checks,
            blockers,
          },
          null,
          2,
        )}\n`,
        'utf8',
      )

      if (blockers.length > 0) {
        throw new Error(
          [
            'Sprint 12b Task 3.1 red gate is correctly failing.',
            'The serialized regression lane is not fully preserved across the current repo-root proof surfaces.',
            ...blockers.map((blocker) => `- ${blocker}`),
            `Proof artifact: ${proofArtifactPath}`,
          ].join('\n'),
        )
      }
    },
    commandTimeoutMs,
  )
})
