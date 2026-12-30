import { parseArgs } from 'node:util'

import { type Kind } from '../../template/kind/index.ts'
import { Template } from '../../template/starter/index.ts'
import { type CliOptions } from '../options/index.ts'

/**
 * Command line flags and help text
 * @class
 */
export class CliArguments {
  /**
   * Command line after the script
   */
  private readonly args: readonly string[]

  /**
   * @param args command line after the script
   */
  public constructor(args: readonly string[]) {
    this.args = args
  }

  /**
   * Usage text for --help
   */
  public static get usage(): string {
    const sections = Template.kinds.flatMap((kind: Kind): string[] => [
      '',
      `Templates for --kind ${kind}:`,
      ...Template.list(kind).map(
        (template: Template): string =>
          `  ${template.name.padEnd(13)} ${template.title}`,
      ),
    ])

    return [
      'Usage: bun create @netifyjs [folder] [options]',
      '       npm create @netifyjs [folder] -- [options]',
      '',
      'Options:',
      '  -k, --kind <kind>      server or client, server by default',
      '  -t, --template <name>  starter to use',
      '  -r, --runtime <name>   bun or node, the one you ran this with by default',
      '  --no-strict            plain tsconfig',
      '  --no-eslint            leave out ESLint',
      '  --no-prettier          leave out Prettier',
      '  --no-tests             leave out the tests',
      '  --no-install           skip installing packages',
      '  --no-git               skip git init',
      '  -h, --help             show this help',
      '  -v, --version          show the version',
      ...sections,
    ].join('\n')
  }

  /**
   * Reads flags and arguments
   */
  public parse(): CliOptions {
    const separator = this.args.indexOf('--')
    const { values, positionals } = parseArgs({
      /**
       * What was typed, minus the first separator that Bun passes on
       */
      args: this.args.filter(
        (_arg: string, index: number): boolean => index !== separator,
      ),
      /**
       * The folder comes without a flag
       */
      allowPositionals: true,
      /**
       * Lets --no-install and --no-git through
       */
      allowNegative: true,
      /**
       * Every flag it knows
       */
      options: {
        /**
         * Server or client
         */
        kind: { type: 'string', short: 'k' },
        /**
         * Starter name
         */
        template: { type: 'string', short: 't' },
        /**
         * Bun or Node.js
         */
        runtime: { type: 'string', short: 'r' },
        /**
         * Strict tsconfig
         */
        strict: { type: 'boolean' },
        /**
         * ESLint
         */
        eslint: { type: 'boolean' },
        /**
         * Prettier
         */
        prettier: { type: 'boolean' },
        /**
         * Tests
         */
        tests: { type: 'boolean' },
        /**
         * Installs packages
         */
        install: { type: 'boolean' },
        /**
         * Starts a git repository
         */
        git: { type: 'boolean' },
        /**
         * Prints usage
         */
        help: { type: 'boolean', short: 'h', default: false },
        /**
         * Prints the version
         */
        version: { type: 'boolean', short: 'v', default: false },
      },
    })

    if (positionals.length > 1) throw new Error('Too many arguments')

    return {
      directory: positionals[0] ?? null,
      kind: values.kind ?? null,
      runtime: values.runtime ?? null,
      template: values.template ?? null,
      features: new Map<string, boolean>(
        Object.entries({
          strict: values.strict,
          eslint: values.eslint,
          prettier: values.prettier,
          tests: values.tests,
        }).filter(
          (entry: [string, boolean | undefined]): entry is [string, boolean] =>
            entry[1] !== undefined,
        ),
      ),
      install: values.install ?? null,
      git: values.git ?? null,
      help: values.help,
      version: values.version,
    }
  }
}
