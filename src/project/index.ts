import { execFile } from 'node:child_process'
import {
  cp,
  lstat,
  readdir,
  readFile,
  rename,
  writeFile,
} from 'node:fs/promises'
import { basename, join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import validate from 'validate-npm-package-name'

import { Feature } from '../feature/extra/index.ts'
import { type Runtime } from '../runtime/index.ts'
import { type Template } from '../template/starter/index.ts'

/**
 * The parts of package.json a project fills in
 */
type PackageJson = {
  /**
   * npm name
   */
  name: string
  /**
   * Runtime packages
   */
  dependencies: Record<string, string>
  /**
   * Tooling packages
   */
  devDependencies: Record<string, string>
  /**
   * Commands the package manager runs
   */
  scripts: Record<string, string>
}

/**
 * A new project on disk, built from a starter
 * @class
 */
export class Project {
  /**
   * Where the starters live inside this package
   */
  public static readonly templates: string = join(
    import.meta.dirname,
    '..',
    '..',
    'templates',
  )

  /**
   * Package and file that open a server in the inspector
   */
  private static readonly inspect: string = '@netifyjs/inspector src/index.ts'

  /**
   * Absolute folder it goes in
   */
  public readonly directory: string

  /**
   * npm name, taken from the folder
   */
  public readonly name: string

  /**
   * Starter it's built from
   */
  public readonly template: Template

  /**
   * Tooling it starts with
   */
  public readonly features: readonly Feature[]

  /**
   * What it runs on
   */
  public readonly runtime: Runtime

  /**
   * @param directory folder it goes in, relative or absolute
   * @param template starter to build from
   * @param features tooling it starts with
   * @param runtime what it runs on
   */
  public constructor(
    directory: string,
    template: Template,
    features: readonly Feature[],
    runtime: Runtime,
  ) {
    this.directory = resolve(directory)
    this.name = basename(this.directory)
    this.template = template
    this.features = features
    this.runtime = runtime
  }

  /**
   * Why a project can't go in this folder, or null
   * @param directory folder it would go in
   */
  public static async refusal(directory: string): Promise<string | null> {
    const target = resolve(directory)
    const name = basename(target)
    if (!validate(name).validForNewPackages) {
      return 'Folder name is not a valid package name'
    }

    try {
      const stats = await lstat(target)
      if (stats.isSymbolicLink()) return 'Folder cannot be a symlink'
      if (!stats.isDirectory()) return 'Path is not a folder'

      const entries = await readdir(target)
      return entries.length > 0 ? 'Folder is not empty' : null
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        return null
      }

      throw new Error('Folder cannot be read', { cause: error })
    }
  }

  /**
   * Copies the files and fills in package.json
   * @param versions latest version of each Netify package
   */
  public async write(versions: ReadonlyMap<string, string>): Promise<void> {
    const reason = await Project.refusal(this.directory)
    if (reason !== null) throw new Error(reason)

    const base = join(Project.templates, 'base')
    const runtime = join(Project.templates, 'runtimes', this.runtime.name)
    const starter = join(Project.templates, this.template.path)

    await cp(base, this.directory, { recursive: true })
    await cp(runtime, this.directory, { recursive: true })
    await cp(starter, this.directory, {
      recursive: true,
      filter: (source: string): boolean => this.keeps(starter, source),
    })
    for (const feature of this.features) {
      await cp(feature.directory(Project.templates), this.directory, {
        recursive: true,
        filter: (source: string): boolean =>
          basename(source) !== Feature.manifest,
      })
    }

    await rename(
      join(this.directory, 'gitignore'),
      join(this.directory, '.gitignore'),
    )
    await this.adapt()

    const path = join(this.directory, 'package.json')
    const manifest = JSON.parse(await readFile(path, 'utf8')) as PackageJson
    manifest.name = this.name
    for (const dependency of this.template.dependencies) {
      const version = versions.get(dependency)
      if (version === undefined || version.length === 0) {
        throw new Error('Version is missing')
      }

      manifest.dependencies[dependency] = `^${version}`
    }

    if (this.template.kind === 'server') {
      manifest.scripts['inspect'] = `${this.runtime.runner} ${Project.inspect}`
    }

    await this.tooling(manifest)
    await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`)
  }

  /**
   * Whether a starter file comes along
   * @param starter root of the starter
   * @param source file or folder being copied
   */
  private keeps(starter: string, source: string): boolean {
    if (relative(starter, source) !== 'tests') return true

    return this.features.some(
      (feature: Feature): boolean => feature.name === 'tests',
    )
  }

  /**
   * Fits the config and code to the runtime
   */
  private async adapt(): Promise<void> {
    const files = await readdir(this.directory, { recursive: true })

    for (const file of files) {
      if (!file.endsWith('.ts') && file !== 'tsconfig.json') continue

      const path = join(this.directory, file)
      await writeFile(path, this.runtime.adapt(await readFile(path, 'utf8')))
    }
  }

  /**
   * Adds each feature's scripts and tools, and the check script
   * @param manifest package.json being filled in
   */
  private async tooling(manifest: PackageJson): Promise<void> {
    const steps = [`${this.runtime.manager} run typecheck`]

    for (const feature of this.features) {
      const added = await feature.read(Project.templates, this.runtime)
      Object.assign(manifest.scripts, added.scripts)
      Object.assign(manifest.devDependencies, added.devDependencies)
      if (added.check !== undefined) steps.push(added.check)
    }

    manifest.scripts['check'] = steps.join(' && ')
    manifest.devDependencies = Object.fromEntries(
      Object.entries(manifest.devDependencies).toSorted(
        ([left]: [string, string], [right]: [string, string]): number =>
          left.localeCompare(right),
      ),
    )
  }

  /**
   * Installs packages with the runtime's package manager
   */
  public async install(): Promise<void> {
    await this.run(
      this.runtime.manager,
      ['install'],
      'Install failed',
      process.platform === 'win32',
    )
  }

  /**
   * Whether git can be found
   */
  public async trackable(): Promise<boolean> {
    try {
      await this.run('git', ['--version'], 'Git is missing')
      return true
    } catch {
      return false
    }
  }

  /**
   * Starts a git repository with every file staged
   */
  public async initialise(): Promise<void> {
    await this.run('git', ['init', '--quiet'], 'Git init failed')
    await this.run('git', ['add', '--all'], 'Git add failed')
  }

  /**
   * Makes the first commit
   */
  public async commit(): Promise<void> {
    await this.run(
      'git',
      ['commit', '--quiet', '--message', 'Start from @netifyjs/create'],
      'Git commit failed',
    )
  }

  /**
   * Runs a command in the project and throws with its output if it fails
   * @param program what to run
   * @param args its arguments
   * @param failure message for the error
   * @param shell whether it goes through a shell
   */
  private async run(
    program: string,
    args: readonly string[],
    failure: string,
    shell = false,
  ): Promise<void> {
    try {
      await promisify(execFile)(program, args, { cwd: this.directory, shell })
    } catch (cause) {
      throw new Error(failure, { cause })
    }
  }
}
