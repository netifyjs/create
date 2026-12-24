import { afterEach, expect, test } from 'bun:test'
import {
  existsSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Feature } from '../../src/feature/index.ts'
import { Project } from '../../src/project/index.ts'
import { Runtime } from '../../src/runtime/index.ts'
import { type Kind, Template } from '../../src/template/index.ts'
import { caught } from '../fixtures/rejection/index.ts'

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

const versions = new Map<string, string>([['@netifyjs/netify', '1.2.3']])

afterEach((): void => {
  for (const path of folders.splice(0)) {
    rmSync(path, { recursive: true, force: true })
  }
})

test('writes a starter with its name, packages and gitignore', async (): Promise<void> => {
  const directory = join(folder(), 'my-game')
  const project = new Project(
    directory,
    starter('websocket'),
    Feature.all,
    Runtime.bun,
  )

  await project.write(versions)
  const manifest = (await Bun.file(join(directory, 'package.json')).json()) as {
    name: string
    dependencies: Record<string, string>
    scripts: Record<string, string>
  }

  expect<string>(manifest.name).toBe('my-game')
  expect<Record<string, string>>(manifest.dependencies).toEqual({
    '@netifyjs/netify': '^1.2.3',
  })
  expect<boolean>(existsSync(join(directory, '.gitignore'))).toBe(true)
  expect<boolean>(existsSync(join(directory, 'gitignore'))).toBe(false)
  expect<string | undefined>(manifest.scripts['check']).toBe(
    'bun run typecheck && bun run lint && bun --bun prettier --check . && bun test',
  )

  expect<string | undefined>(manifest.scripts['inspect']).toBe(
    'bunx @netifyjs/inspector src/index.ts',
  )

  const bot = join(folder(), 'my-bot')
  await new Project(
    bot,
    starter('tcp', 'client'),
    Feature.all,
    Runtime.bun,
  ).write(versions)
  expect<string>(
    await Bun.file(join(bot, 'package.json')).text(),
  ).not.toContain('inspect')
  expect<string>(await Bun.file(join(bot, 'src', 'index.ts')).text()).toContain(
    'ChatClient',
  )
})

test('leaves out the extras nobody picked', async (): Promise<void> => {
  const directory = join(folder(), 'bare')
  const strict = Feature.named('strict')
  if (strict === null) throw new Error('Feature is unknown')

  await new Project(directory, starter('tcp'), [strict], Runtime.bun).write(
    versions,
  )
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
    inspect: 'bunx @netifyjs/inspector src/index.ts',
    check: 'bun run typecheck',
  })
  expect<string[]>(Object.keys(manifest.devDependencies)).toEqual([
    '@types/bun',
    'typescript',
  ])
})

test('fits a starter to Node.js', async (): Promise<void> => {
  const directory = join(folder(), 'my-node-game')
  await new Project(directory, starter('tcp'), Feature.all, Runtime.node).write(
    versions,
  )
  const manifest = (await Bun.file(join(directory, 'package.json')).json()) as {
    scripts: Record<string, string>
    devDependencies: Record<string, string>
  }

  expect<Record<string, string>>(manifest.scripts).toEqual({
    dev: 'node --watch src/index.ts',
    start: 'node src/index.ts',
    typecheck: 'tsc --noEmit',
    lint: 'eslint .',
    format: 'prettier --write .',
    test: 'vitest run',
    inspect: 'npx @netifyjs/inspector src/index.ts',
    check:
      'npm run typecheck && npm run lint && prettier --check . && npm test',
  })
  expect<string[]>(Object.keys(manifest.devDependencies)).toContain(
    '@types/node',
  )
  expect<string[]>(Object.keys(manifest.devDependencies)).not.toContain(
    '@types/bun',
  )
  expect<string>(
    await Bun.file(join(directory, 'tsconfig.json')).text(),
  ).toContain('"types": ["node"]')
  expect<string>(
    await Bun.file(join(directory, 'tests', 'server', 'index.test.ts')).text(),
  ).toContain("from 'vitest'")
})

test('turns down a bad name, symlink, file or busy folder', async (): Promise<void> => {
  const root = folder()
  const busy = join(root, 'busy')
  await new Project(busy, starter('tcp'), Feature.all, Runtime.bun).write(
    versions,
  )
  writeFileSync(join(busy, 'notes.txt'), 'hello')

  const plain = join(root, 'plain')
  writeFileSync(plain, 'file')

  const link = join(root, 'link')
  symlinkSync(folder(), link)

  expect<string | null>(await Project.refusal(join(root, 'Bad Name'))).toBe(
    'Folder name is not a valid package name',
  )
  expect<string | null>(await Project.refusal(busy)).toBe('Folder is not empty')
  expect<string | null>(await Project.refusal(plain)).toBe(
    'Path is not a folder',
  )
  expect<string | null>(await Project.refusal(link)).toBe(
    'Folder cannot be a symlink',
  )
  expect<string | null>(await Project.refusal(join(root, 'fresh'))).toBe(null)
  expect<string>(
    (
      await caught(
        new Project(link, starter('tcp'), Feature.all, Runtime.bun).write(
          versions,
        ),
      )
    ).message,
  ).toBe('Folder cannot be a symlink')
  expect<string>(
    (
      await caught(
        new Project(
          join(root, 'empty-version'),
          starter('tcp'),
          Feature.all,
          Runtime.bun,
        ).write(new Map<string, string>([['@netifyjs/netify', '']])),
      )
    ).message,
  ).toBe('Version is missing')
})

test('gives every starter an entry and a test with no Bun calls', async (): Promise<void> => {
  for (const template of Template.all) {
    const root = join(Project.templates, template.path)

    expect<boolean>(existsSync(join(root, 'src', 'index.ts'))).toBe(true)
    expect<boolean>(existsSync(join(root, 'tests'))).toBe(true)
    for await (const file of new Bun.Glob('**/*.ts').scan(root)) {
      expect<string>(await Bun.file(join(root, file)).text()).not.toContain(
        'Bun.',
      )
    }
  }
})
