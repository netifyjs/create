import { intro, log, outro, spinner, type SpinnerResult } from '@clack/prompts'
import { readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

import { Project } from '../../project/index.ts'
import { Palette } from '../../prompt/palette/index.ts'
import { Prompts } from '../../prompt/questions/index.ts'
import { Registry } from '../../registry/index.ts'
import { CliArguments } from '../arguments/index.ts'
import { CliInterview } from '../interview/index.ts'
import { type CliOptions } from '../options/index.ts'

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
   * Pieces everything is drawn with
   */
  private readonly palette: Palette

  /**
   * Resolves the project choices
   */
  private readonly interview: CliInterview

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
    this.palette = new Palette()
    this.interview = new CliInterview(
      options,
      interactive,
      new Prompts(this.palette),
      Cli.defaultDirectory,
    )
  }

  /**
   * Usage text for --help
   */
  public static get usage(): string {
    return CliArguments.usage
  }

  /**
   * Reads flags and arguments
   * @param args command line after the script
   */
  public static parse(args: readonly string[]): CliOptions {
    return new CliArguments(args).parse()
  }

  /**
   * Version of this package
   */
  public static async version(): Promise<string> {
    const path = join(import.meta.dirname, '..', '..', '..', 'package.json')
    const manifest = JSON.parse(await readFile(path, 'utf8')) as {
      readonly version: string
    }

    return manifest.version
  }

  /**
   * Runs the CLI and reports failures
   * @param args command line after the script
   */
  public static async main(args: readonly string[]): Promise<void> {
    try {
      const interactive =
        Boolean(process.stdin.isTTY as boolean | undefined) &&
        Boolean(process.stdout.isTTY as boolean | undefined)
      const cli = new Cli(Cli.parse(args), new Registry(), interactive)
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
   * Asks for anything missing and writes the project
   */
  public async run(): Promise<void> {
    if (this.options.help) {
      console.log(Cli.usage)
      return
    }

    if (this.options.version) {
      console.log(await Cli.version())
      return
    }

    intro('@netifyjs/create')
    const directory = await this.interview.directory()
    const reason = await Project.refusal(directory)
    if (reason !== null) throw new Error(reason)

    const kind = await this.interview.kind()
    const template = await this.interview.template(kind)
    const runtime = await this.interview.runtime()
    const features = await this.interview.features()
    const install = await this.interview.confirm(
      this.options.install,
      'Install packages now?',
    )
    const git = await this.interview.confirm(
      this.options.git,
      'Start a git repository?',
    )
    const project = new Project(directory, template, features, runtime)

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

    outro(Cli.nextSteps(project, install))
  }

  /**
   * Writes the files and installs packages
   * @param project what to write
   * @param install whether to install packages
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
   * Starts git and makes the first commit
   * @param project what was written
   */
  private async track(project: Project): Promise<void> {
    if (!(await project.trackable())) {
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
   * @param installed whether packages are installed
   * @param from folder the commands start from
   */
  public static nextSteps(
    project: Project,
    installed: boolean,
    from: string = process.cwd(),
  ): string {
    const folder = relative(from, project.directory)
    const steps: string[] = []
    if (folder.length > 0) {
      const target = /\s/.test(folder) ? JSON.stringify(folder) : folder
      steps.push(`cd ${target}`)
    }

    if (!installed) steps.push(`${project.runtime.manager} install`)
    steps.push(`${project.runtime.manager} run dev`)

    return `Next:\n  ${steps.join('\n  ')}`
  }
}
