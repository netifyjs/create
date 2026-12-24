import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { type Runtime } from '../../runtime/index.ts'
import { type FeatureManifest } from '../manifest/index.ts'
import { type FeatureTooling } from '../tooling/index.ts'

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
    Feature.of('tests', 'Tests', 'a first test to build on'),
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
   * @param runtime what the project runs on
   */
  public async read(
    templates: string,
    runtime: Runtime,
  ): Promise<FeatureTooling> {
    const path = join(this.directory(templates), Feature.manifest)
    const manifest = JSON.parse(await readFile(path, 'utf8')) as FeatureManifest
    const tooling = manifest[runtime.name]

    return {
      ...tooling,
      devDependencies: {
        ...manifest.devDependencies,
        ...tooling?.devDependencies,
      },
    }
  }
}
