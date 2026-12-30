import { expect, test } from 'bun:test'

import { Cli, type CliOptions } from '../../src/cli/index.ts'
import { Project } from '../../src/project/index.ts'
import { Registry } from '../../src/registry/index.ts'
import { Runtime } from '../../src/runtime/index.ts'
import { Template } from '../../src/template/index.ts'
import { caught } from '../fixtures/rejection/index.ts'

/**
 * Runs the CLI with nobody there to answer prompts
 * @param args command line
 */
const unattended = (args: readonly string[]): Promise<void> =>
  new Cli(Cli.parse(args), new Registry('http://127.0.0.1:9'), false).run()

test('reads the folder, side, starter and switches', (): void => {
  expect<CliOptions>(
    Cli.parse([
      'my-game',
      '-k',
      'client',
      '-t',
      'udp',
      '-r',
      'node',
      '--no-eslint',
      '--tests',
      '--no-install',
      '--no-git',
    ]),
  ).toEqual({
    directory: 'my-game',
    kind: 'client',
    runtime: 'node',
    template: 'udp',
    features: new Map<string, boolean>([
      ['eslint', false],
      ['tests', true],
    ]),
    install: false,
    git: false,
    help: false,
    version: false,
  })
  expect<CliOptions>(Cli.parse([])).toEqual({
    directory: null,
    kind: null,
    runtime: null,
    template: null,
    features: new Map<string, boolean>(),
    install: null,
    git: null,
    help: false,
    version: false,
  })
  expect<string | null>(Cli.parse(['my-game', '--', '-k', 'client']).kind).toBe(
    'client',
  )
  expect<string | null>(Cli.parse(['--', '--', '-games/one']).directory).toBe(
    '-games/one',
  )
  expect<() => CliOptions>((): CliOptions => Cli.parse(['one', 'two'])).toThrow(
    'Too many arguments',
  )
})

test('stops with a reason when it cannot ask what is missing', async (): Promise<void> => {
  const folder = `${Bun.env['TMPDIR'] ?? '/tmp'}/netify-create-${String(Date.now())}`

  expect<string>((await caught(unattended([]))).message).toBe(
    'Folder is missing',
  )
  expect<string>((await caught(unattended([folder]))).message).toBe(
    'Template is missing',
  )
  expect<string>(
    (await caught(unattended([folder, '-t', 'carrier-pigeon']))).message,
  ).toBe('Template is unknown')
  expect<string>(
    (await caught(unattended([folder, '-k', 'both', '-t', 'tcp']))).message,
  ).toBe('Kind is unknown')
  expect<string>(
    (await caught(unattended([folder, '-t', 'tcp', '-r', 'deno']))).message,
  ).toBe('Runtime is unknown')
})

test('lists both sides and their starters in the help', (): void => {
  expect<string>(Cli.usage).toContain('Templates for --kind client:')
  expect<string>(Cli.usage).toContain('Reliable UDP client')
  expect<string>(Cli.usage).toContain('--no-install')
  expect<boolean>(Cli.parse(['-v']).version).toBe(true)
})

test('formats next steps for current, plain and spaced folders', (): void => {
  const template = Template.named('server', 'tcp')
  if (template === null) throw new Error('Template is unknown')

  const root = '/tmp/workspace'
  expect<string>(
    Cli.nextSteps(new Project('.', template, [], Runtime.bun), false),
  ).toBe('Next:\n  bun install\n  bun run dev')
  expect<string>(
    Cli.nextSteps(
      new Project(`${root}/my-game`, template, [], Runtime.node),
      true,
      root,
    ),
  ).toBe('Next:\n  cd my-game\n  npm run dev')
  expect<string>(
    Cli.nextSteps(
      new Project(`${root}/my games/my-game`, template, [], Runtime.bun),
      false,
      root,
    ),
  ).toBe('Next:\n  cd "my games/my-game"\n  bun install\n  bun run dev')
})

test('picks the runtime of whoever ran it', (): void => {
  expect<Runtime>(Runtime.current('bun/1.5.0 npm/? node/v26.3.0')).toBe(
    Runtime.bun,
  )
  expect<Runtime>(Runtime.current('npm/11.4.2 node/v24.20.0 linux x64')).toBe(
    Runtime.node,
  )
})
