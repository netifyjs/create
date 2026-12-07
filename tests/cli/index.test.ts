import { expect, test } from 'bun:test'

import { Cli, type CliOptions } from '../../src/cli/index.ts'
import { Registry } from '../../src/registry/index.ts'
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
      '--no-eslint',
      '--tests',
      '--no-install',
      '--no-git',
    ]),
  ).toEqual({
    directory: 'my-game',
    kind: 'client',
    template: 'udp',
    features: new Map<string, boolean>([
      ['eslint', false],
      ['tests', true],
    ]),
    install: false,
    git: false,
    help: false,
  })
  expect<CliOptions>(Cli.parse([])).toEqual({
    directory: null,
    kind: null,
    template: null,
    features: new Map<string, boolean>(),
    install: null,
    git: null,
    help: false,
  })
})

test('stops with a reason when it cannot ask what is missing', async (): Promise<void> => {
  const folder = `${Bun.env['TMPDIR'] ?? '/tmp'}/create-netify-${String(Date.now())}`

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
    (await caught(unattended([folder, '-k', 'client', '-t', 'sharded'])))
      .message,
  ).toBe('Template is unknown')
  expect<string>(
    (await caught(unattended([folder, '-k', 'both', '-t', 'tcp']))).message,
  ).toBe('Kind is unknown')
})

test('lists both sides and their starters in the help', (): void => {
  expect<string>(Cli.usage).toContain('Templates for --kind client:')
  expect<string>(Cli.usage).toContain('SmartFoxServer Pro bot')
  expect<string>(Cli.usage).toContain('--no-install')
})
