/**
 * What npm says about a package's latest release
 */
type Manifest = {
  /**
   * Version behind the latest tag
   */
  readonly version: string
}

/**
 * Looks up current versions on npm
 * @class
 */
export class Registry {
  /**
   * npm's public registry
   */
  public static readonly defaultUrl: string = 'https://registry.npmjs.org'

  /**
   * Registry the lookups go to
   */
  private readonly url: string

  /**
   * @param url registry address, npm's by default
   */
  public constructor(url: string = Registry.defaultUrl) {
    this.url = url
  }

  /**
   * Latest version of each package, keyed by name
   * @param names npm package names
   */
  public async latest(names: readonly string[]): Promise<Map<string, string>> {
    const versions = await Promise.all(
      names.map((name: string): Promise<string> => this.version(name)),
    )

    return new Map<string, string>(
      names.map((name: string, index: number): [string, string] => [
        name,
        versions[index] ?? '',
      ]),
    )
  }

  /**
   * Latest version of one package
   * @param name npm package name
   */
  private async version(name: string): Promise<string> {
    let response: Response
    try {
      response = await fetch(`${this.url}/${name}/latest`)
    } catch (cause) {
      throw new Error('npm registry is unreachable', { cause })
    }

    if (!response.ok) {
      throw new Error(`Version lookup failed for ${name}`, {
        cause: new Error(`HTTP ${String(response.status)}`),
      })
    }

    const manifest = (await response.json()) as Partial<Manifest>
    if (typeof manifest.version !== 'string') {
      throw new Error(`Version is missing for ${name}`)
    }

    return manifest.version
  }
}
