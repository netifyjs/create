import {
  cancel,
  intro,
  isCancel,
  log,
  outro,
  spinner,
  type SpinnerResult,
} from '@clack/prompts'
import { relative } from 'node:path'
import { parseArgs } from 'node:util'

import manifest from '../../package.json' with { type: 'json' }

import { Feature } from '../feature/index.ts'
import { Project } from '../project/index.ts'
import { type Choice, Palette, Prompts } from '../prompt/index.ts'
import { Registry } from '../registry/index.ts'
import { type Kind, Template } from '../template/index.ts'

/**
 * What the command line asked for
 */
export type CliOptions = {
  /**
   * Folder to create, or null to ask
   */
  readonly directory: string | null
  /**
   * Server or client, or null to ask
   */
  readonly kind: string | null
  /**
   * Starter name, or null to ask
   */
  readonly template: string | null
  /**
   * Features switched on or off by flag, by name
   */
  readonly features: ReadonlyMap<string, boolean>
  /**
   * Whether to run bun install, or null to ask
   */
  readonly install: boolean | null
  /**
   * Whether to start a git repository, or null to ask
   */
  readonly git: boolean | null
  /**
   * Whether to print usage and stop
   */
  readonly help: boolean
  /**
   * Whether to print the version and stop
   */
  readonly version: boolean
}

/**
 * Asks what to build and writes a new project
 * @class
 */
export class Cli {
  /**
   * Folder offered by default
   */
  public static readonly defaultDirectory: string = 'netify-app'

  /**
   * Parsed flags and arguments
   */
  private readonly options: CliOptions

  /**
   * Where versions come from
   */
  private readonly registry: Registry

  /**
   * Whether someone is there to answer prompts
   */
  private readonly interactive: boolean

  /**
   * Pieces everything is drawn with
   */
  private readonly palette: Palette

  /**
   * Asks the questions
   */
  private readonly prompts: Prompts

  /**
   * @param options parsed flags and arguments
   * @param registry where versions come from
   * @param interactive whether prompts can be shown
   */
  public constructor(
    options: CliOptions,
    registry: Registry,
    interactive: boolean,
  ) {
    this.options = options
    this.registry = registry
    this.interactive = interactive
    this.palette = new Palette()
    this.prompts = new Prompts(this.palette)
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
      '',
      'Options:',
      '  -k, --kind <kind>      server or client, server by default',
      '  -t, --template <name>  starter to use',
      '  --no-strict            plain tsconfig',
      '  --no-eslint            leave out ESLint',
      '  --no-prettier          leave out Prettier',
      '  --no-tests             leave out the tests',
      '  --no-install           skip bun install',
      '  --no-git               skip git init',
      '  -h, --help             show this help',
      '  -v, --version          show the version',
      ...sections,
    ].join('\n')
  }

  /**
   * Reads flags and arguments
   * @param args command line after the script
   */
  public static parse(args: readonly string[]): CliOptions {
    const { values, positionals } = parseArgs({
      /**
       * What was typed
       */
      args: [...args],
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
         * Runs bun install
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

    return {
      directory: positionals[0] ?? null,
      kind: values.kind ?? null,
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

  /**
   * Runs the whole thing and turns failures into a message and exit code
   * @param args command line after the script
   */
  public static async main(args: readonly string[]): Promise<void> {
    try {
      const cli = new Cli(Cli.parse(args), new Registry(), process.stdin.isTTY)
      await cli.run()
    } catch (error) {
      log.error(Cli.describe(error))
      process.exitCode = 1
    }
  }

  /**
   * An error and its causes, one per line
   * @param error what was thrown
   */
  private static describe(error: unknown): string {
    const lines: string[] = []
    let current: unknown = error
    while (current instanceof Error) {
      lines.push(current.message)
      current = current.cause
    }

    if (lines.length === 0) lines.push(String(error))
    return lines.join('\n')
  }

  /**
   * Asks for anything missing, then writes and sets up the project
   */
  public async run(): Promise<void> {
    if (this.options.help) {
      console.log(Cli.usage)
      return
    }

    if (this.options.version) {
      console.log(manifest.version)
      return
    }

    intro('@netifyjs/create')
    const directory = this.options.directory ?? (await this.askDirectory())
    const reason = await Project.refusal(directory)
    if (reason !== null) throw new Error(reason)

    const kind = await this.pickKind()
    const template = await this.pickTemplate(kind)
    const features = await this.pickFeatures()
    const install = await this.decide(
      this.options.install,
      'Install packages now?',
    )
    const git = await this.decide(this.options.git, 'Start a git repository?')
    const project = new Project(directory, template, features)

    const progress = spinner({
      /**
       * Spins in the terminal's own colour
       * @param frame one frame of the spinner
       */
      styleFrame: (frame: string): string => this.palette.strong(frame),
    })
    progress.start('Looking up versions')
    try {
      await this.build(project, install, progress)
    } catch (error) {
      progress.error('Project was not finished')
      throw error
    }

    progress.clear()
    log.message(`Created ${project.name}`, {
      /**
       * Grey like the answered questions
       */
      symbol: this.palette.guide('◇'),
    })
    if (git) await this.track(project)

    outro(this.nextSteps(project, install))
  }

  /**
   * Writes the files and installs packages
   * @param project what to write
   * @param install whether to run bun install
   * @param progress spinner to keep up to date
   */
  private async build(
    project: Project,
    install: boolean,
    progress: SpinnerResult,
  ): Promise<void> {
    const versions = await this.registry.latest(project.template.dependencies)

    progress.message('Writing files')
    await project.write(versions)
    if (!install) return

    progress.message('Installing packages')
    await project.install()
  }

  /**
   * Starts git and makes the first commit, warning if the commit can't be made
   * @param project what was written
   */
  private async track(project: Project): Promise<void> {
    if (Bun.which('git') === null) {
      log.warn('Git is not installed, skipped git init')
      return
    }

    await project.initialise()
    try {
      await project.commit()
    } catch (error) {
      log.warn(`First commit was not made\n${Cli.describe(error)}`)
    }
  }

  /**
   * Commands to get going
   * @param project what was written
   * @param installed whether bun install ran
   */
  private nextSteps(project: Project, installed: boolean): string {
    const folder = relative(process.cwd(), project.directory)
    const steps = [`cd ${folder}`]
    if (!installed) steps.push('bun install')
    steps.push('bun run dev')

    return `Next:\n  ${steps.join('\n  ')}`
  }

  /**
   * Asks where the project goes
   */
  private async askDirectory(): Promise<string> {
    if (!this.interactive) throw new Error('Folder is missing')

    const answer = await this.prompts.text(
      'Where should the project go?',
      Cli.defaultDirectory,
    )
    return Cli.answered<string>(answer)
  }

  /**
   * Takes the side from the flag, or asks
   */
  private async pickKind(): Promise<Kind> {
    const asked = this.options.kind
    if (asked !== null) {
      const kind = Template.kind(asked)
      if (kind === null) throw new Error('Kind is unknown')

      return kind
    }

    if (this.options.template !== null || !this.interactive) return 'server'

    const answer = await this.prompts.select<Kind>(
      'Server or client?',
      Template.kinds.map((kind: Kind): Choice<Kind> => ({
        /**
         * What the answer comes back as
         */
        value: kind,
        /**
         * Shown in the list
         */
        label: kind === 'server' ? 'Server' : 'Client',
        /**
         * Shown next to the highlighted entry
         */
        hint: kind === 'server' ? 'takes connections' : 'connects to one',
      })),
    )
    return Cli.answered<Kind>(answer)
  }

  /**
   * Takes the starter from the flag, or asks for one
   * @param kind server or client
   */
  private async pickTemplate(kind: Kind): Promise<Template> {
    const asked = this.options.template
    if (asked !== null) {
      const template = Template.named(kind, asked)
      if (template === null) throw new Error('Template is unknown')

      return template
    }

    if (!this.interactive) throw new Error('Template is missing')

    const answer = await this.prompts.select<string>(
      'Which starter?',
      Template.list(kind).map((template: Template): Choice<string> => ({
        /**
         * What the answer comes back as
         */
        value: template.name,
        /**
         * Shown in the list
         */
        label: template.title,
        /**
         * Shown next to the highlighted entry
         */
        hint: template.hint,
      })),
    )

    const template = Template.named(kind, Cli.answered<string>(answer))
    if (template === null) throw new Error('Template is unknown')

    return template
  }

  /**
   * Takes features from the flags, or asks which to keep
   */
  private async pickFeatures(): Promise<Feature[]> {
    const flags = this.options.features
    if (flags.size > 0 || !this.interactive) {
      return Feature.all.filter(
        (feature: Feature): boolean => flags.get(feature.name) ?? true,
      )
    }

    const answer = await this.prompts.multiselect<string>(
      'Which extras?',
      Feature.all.map((feature: Feature): Choice<string> => ({
        /**
         * What the answer comes back as
         */
        value: feature.name,
        /**
         * Shown in the list
         */
        label: feature.title,
        /**
         * Shown next to the highlighted entry
         */
        hint: feature.hint,
      })),
      Feature.all.map((feature: Feature): string => feature.name),
    )

    const names = Cli.answered<string[]>(answer)
    return Feature.all.filter((feature: Feature): boolean =>
      names.includes(feature.name),
    )
  }

  /**
   * Takes a yes or no from its flag, or asks
   * @param flag what the flag said, or null
   * @param question what to ask
   */
  private async decide(
    flag: boolean | null,
    question: string,
  ): Promise<boolean> {
    if (flag !== null) return flag
    if (!this.interactive) return true

    const answer = await this.prompts.confirm(question)
    return Cli.answered<boolean>(answer)
  }

  /**
   * Stops if a prompt was cancelled
   * @param answer what the prompt gave back
   */
  private static answered<T>(answer: T | symbol | undefined): T {
    if (answer === undefined) throw new Error('Answer is missing')
    if (!isCancel(answer)) return answer as T

    cancel('Nothing was created')
    process.exit(1)
  }
}
