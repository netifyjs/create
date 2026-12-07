import { randomBytes } from 'node:crypto'
import { cp, readdir, rename, rm } from 'node:fs/promises'
import { basename, join, relative, resolve } from 'node:path'
import validate from 'validate-npm-package-name'

import { Feature } from '../feature/index.ts'
import { type Template } from '../template/index.ts'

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
   * Commands for bun run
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
    import.meta.dir,
    '..',
    '..',
    'templates',
  )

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
   * @param directory folder it goes in, relative or absolute
   * @param template starter to build from
   * @param features tooling it starts with
   */
  public constructor(
    directory: string,
    template: Template,
    features: readonly Feature[],
  ) {
    this.directory = resolve(directory)
    this.name = basename(this.directory)
    this.template = template
    this.features = features
  }

  /**
   * Why a project can't go in this folder, or null
   * @param directory folder it would go in
   */
  public static async refusal(directory: string): Promise<string | null> {
    const name = basename(resolve(directory))
    if (!validate(name).validForNewPackages) {
      return 'Folder name is not a valid package name'
    }

    try {
      const entries = await readdir(directory)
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
    const base = join(Project.templates, 'base')
    const starter = join(Project.templates, this.template.path)

    await cp(base, this.directory, { recursive: true })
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
    await this.secrets()

    const path = join(this.directory, 'package.json')
    const manifest = (await Bun.file(path).json()) as PackageJson
    manifest.name = this.name
    for (const dependency of this.template.dependencies) {
      const version = versions.get(dependency)
      if (version === undefined) throw new Error('Version is missing')

      manifest.dependencies[dependency] = `^${version}`
    }

    await this.tooling(manifest)
    await Bun.write(path, `${JSON.stringify(manifest, null, 2)}\n`)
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
   * Adds each feature's scripts and tools, and the check script
   * @param manifest package.json being filled in
   */
  private async tooling(manifest: PackageJson): Promise<void> {
    const steps = ['bun run typecheck']

    for (const feature of this.features) {
      const added = await feature.read(Project.templates)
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
   * Turns a starter's env file into .env with fresh secrets
   */
  private async secrets(): Promise<void> {
    const source = Bun.file(join(this.directory, 'env'))
    if (!(await source.exists())) return

    const text = await source.text()
    const filled = text.replaceAll('{{secret}}', (): string =>
      randomBytes(32).toString('hex'),
    )

    await Bun.write(join(this.directory, '.env'), filled)
    await rm(join(this.directory, 'env'))
  }

  /**
   * Installs packages with bun install
   */
  public async install(): Promise<void> {
    await this.run(['bun', 'install'], 'Install failed')
  }

  /**
   * Starts a git repository with every file staged
   */
  public async initialise(): Promise<void> {
    await this.run(['git', 'init', '--quiet'], 'Git init failed')
    await this.run(['git', 'add', '--all'], 'Git add failed')
  }

  /**
   * Makes the first commit
   */
  public async commit(): Promise<void> {
    await this.run(
      ['git', 'commit', '--quiet', '--message', 'Start from @netifyjs/create'],
      'Git commit failed',
    )
  }

  /**
   * Runs a command in the project and throws with its output if it fails
   * @param command program and arguments
   * @param failure message for the error
   */
  private async run(command: string[], failure: string): Promise<void> {
    const child = Bun.spawn({
      cmd: command,
      cwd: this.directory,
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const [code, output, errors] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ])
    if (code === 0) return

    throw new Error(failure, { cause: new Error(`${output}${errors}`.trim()) })
  }
}
