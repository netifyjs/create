import { afterEach, expect, test } from 'bun:test'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Feature } from '../../src/feature/index.ts'
import { Project } from '../../src/project/index.ts'
import { type Kind, Template } from '../../src/template/index.ts'

const folders: string[] = []

/**
 * A fresh empty folder to work in
 */
const folder = (): string => {
  const path = mkdtempSync(join(tmpdir(), 'netify-create-'))
  folders.push(path)
  return path
}

/**
 * Looks a starter up by name
 * @param name the starter
 * @param kind server or client
 */
const starter = (name: string, kind: Kind = 'server'): Template => {
  const template = Template.named(kind, name)
  if (template === null) throw new Error('Template is unknown')

  return template
}

const versions = new Map<string, string>([
  ['@netifyjs/netify', '1.2.3'],
  ['@netifyjs/protocol', '4.5.6'],
])

afterEach((): void => {
  for (const path of folders.splice(0)) {
    rmSync(path, { recursive: true, force: true })
  }
})

test('writes a starter with its name, packages and gitignore', async (): Promise<void> => {
  const directory = join(folder(), 'my-game')
  const project = new Project(directory, starter('smartfox'), Feature.all)

  await project.write(versions)
  const manifest = (await Bun.file(join(directory, 'package.json')).json()) as {
    name: string
    dependencies: Record<string, string>
    scripts: Record<string, string>
  }

  expect<string>(manifest.name).toBe('my-game')
  expect<Record<string, string>>(manifest.dependencies).toEqual({
    '@netifyjs/netify': '^1.2.3',
    '@netifyjs/protocol': '^4.5.6',
  })
  expect<boolean>(existsSync(join(directory, '.gitignore'))).toBe(true)
  expect<boolean>(existsSync(join(directory, 'gitignore'))).toBe(false)
  expect<boolean>(existsSync(join(directory, '.env'))).toBe(false)
  expect<string | undefined>(manifest.scripts['check']).toBe(
    'bun run typecheck && bun run lint && bun --bun prettier --check . && bun test',
  )

  const bot = join(folder(), 'my-bot')
  await new Project(bot, starter('smartfox', 'client'), Feature.all).write(
    versions,
  )
  expect<string>(await Bun.file(join(bot, 'src', 'index.ts')).text()).toContain(
    'SmartFoxClient',
  )
})

test('leaves out the extras nobody picked', async (): Promise<void> => {
  const directory = join(folder(), 'bare')
  const strict = Feature.named('strict')
  if (strict === null) throw new Error('Feature is unknown')

  await new Project(directory, starter('tcp'), [strict]).write(versions)
  const manifest = (await Bun.file(join(directory, 'package.json')).json()) as {
    scripts: Record<string, string>
    devDependencies: Record<string, string>
  }

  expect<boolean>(existsSync(join(directory, 'tests'))).toBe(false)
  expect<boolean>(existsSync(join(directory, 'eslint.config.ts'))).toBe(false)
  expect<boolean>(existsSync(join(directory, '.prettierrc'))).toBe(false)
  expect<boolean>(existsSync(join(directory, 'feature.json'))).toBe(false)
  expect<string>(
    await Bun.file(join(directory, 'tsconfig.json')).text(),
  ).toContain('exactOptionalPropertyTypes')
  expect<Record<string, string>>(manifest.scripts).toEqual({
    dev: 'bun --watch src/index.ts',
    start: 'bun src/index.ts',
    typecheck: 'bun --bun tsc --noEmit',
    check: 'bun run typecheck',
  })
  expect<string[]>(Object.keys(manifest.devDependencies)).toEqual([
    '@types/bun',
    'typescript',
  ])
})

test('fills a starter env file with fresh secrets', async (): Promise<void> => {
  const first = join(folder(), 'first')
  const second = join(folder(), 'second')

  await new Project(first, starter('photon'), Feature.all).write(versions)
  await new Project(second, starter('photon'), Feature.all).write(versions)
  const secrets = [first, second].flatMap((directory: string): string[] =>
    [
      ...readFileSync(join(directory, '.env'), 'utf8').matchAll(
        /=([0-9a-f]{64})$/gm,
      ),
    ].map((match: RegExpMatchArray): string => match[1] ?? ''),
  )

  expect<boolean>(existsSync(join(first, 'env'))).toBe(false)
  expect<number>(secrets.length).toBe(4)
  expect<number>(new Set<string>(secrets).size).toBe(4)
  expect<string>(await Bun.file(join(first, '.gitignore')).text()).toContain(
    '.env',
  )
})

test('turns down a bad name or a folder with files in it', async (): Promise<void> => {
  const busy = join(folder(), 'busy')
  await new Project(busy, starter('tcp'), Feature.all).write(versions)
  writeFileSync(join(busy, 'notes.txt'), 'hello')

  expect<string | null>(await Project.refusal(join(folder(), 'Bad Name'))).toBe(
    'Folder name is not a valid package name',
  )
  expect<string | null>(await Project.refusal(busy)).toBe('Folder is not empty')
  expect<string | null>(await Project.refusal(join(folder(), 'fresh'))).toBe(
    null,
  )
})

test('gives every starter an entry and a test', (): void => {
  for (const template of Template.all) {
    const root = join(Project.templates, template.path)

    expect<boolean>(existsSync(join(root, 'src', 'index.ts'))).toBe(true)
    expect<boolean>(existsSync(join(root, 'tests'))).toBe(true)
  }
})
