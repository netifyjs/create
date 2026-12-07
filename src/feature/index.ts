import { join } from 'node:path'

/**
 * What a feature adds to package.json
 */
export type FeatureManifest = {
  /**
   * Scripts it brings
   */
  readonly scripts?: Readonly<Record<string, string>>
  /**
   * Tools it needs
   */
  readonly devDependencies?: Readonly<Record<string, string>>
  /**
   * Step it adds to bun run check
   */
  readonly check?: string
}

/**
 * Tooling a project can start with or leave out
 * @class
 */
export class Feature {
  /**
   * File in each feature folder that describes it
   */
  public static readonly manifest: string = 'feature.json'

  /**
   * Every feature, in the order the picker shows them
   */
  public static readonly all: readonly Feature[] = [
    Feature.of('strict', 'Strict TypeScript', 'extra checks in tsconfig'),
    Feature.of('eslint', 'ESLint', 'strict type-checked rules'),
    Feature.of('prettier', 'Prettier', 'no semicolons, single quotes'),
    Feature.of('tests', 'Tests', 'bun test with a first test'),
  ]

  /**
   * Folder name under features, and the flag after --no-
   */
  public readonly name: string

  /**
   * Shown in the picker
   */
  public readonly title: string

  /**
   * Shown next to the highlighted entry
   */
  public readonly hint: string

  /**
   * @param name folder and flag name
   * @param title picker label
   * @param hint picker detail
   */
  private constructor(name: string, title: string, hint: string) {
    this.name = name
    this.title = title
    this.hint = hint
  }

  /**
   * Builds one entry of the list
   * @param name folder and flag name
   * @param title picker label
   * @param hint picker detail
   */
  private static of(name: string, title: string, hint: string): Feature {
    return new Feature(name, title, hint)
  }

  /**
   * Finds a feature by name, or null
   * @param name what was asked for
   */
  public static named(name: string): Feature | null {
    return (
      Feature.all.find((feature: Feature): boolean => feature.name === name) ??
      null
    )
  }

  /**
   * Its folder under the templates folder
   * @param templates where the templates live
   */
  public directory(templates: string): string {
    return join(templates, 'features', this.name)
  }

  /**
   * What it adds to package.json
   * @param templates where the templates live
   */
  public async read(templates: string): Promise<FeatureManifest> {
    const path = join(this.directory(templates), Feature.manifest)
    return (await Bun.file(path).json()) as FeatureManifest
  }
}
