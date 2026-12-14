import validate from 'validate-npm-package-name'

/**
 * What npm says about a package's latest release
 */
type Manifest = {
  /**
   * Version behind the latest tag
   */
  readonly version?: unknown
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
   * Strict semver pattern
   */
  private static readonly semver: RegExp =
    /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

  /**
   * Timeout for registry lookups in milliseconds
   */
  private static readonly timeout: number = 10_000

  /**
   * Registry the lookups go to
   */
  private readonly url: string

  /**
   * @param url registry address, npm's by default
   */
  public constructor(url: string = Registry.defaultUrl) {
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch (cause) {
      throw new Error('Registry URL is invalid', { cause })
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Registry URL must use http or https')
    }

    this.url = url.replace(/\/+$/, '')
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
   * Why a package name cannot be looked up, or null
   * @param name npm package name
   */
  private static refusal(name: string): string | null {
    if (
      !validate(name).validForOldPackages ||
      name.includes('?') ||
      name.includes('#') ||
      name.includes('..')
    ) {
      return 'Package name is invalid'
    }

    return null
  }

  /**
   * Latest version of one package
   * @param name npm package name
   */
  private async version(name: string): Promise<string> {
    const reason = Registry.refusal(name)
    if (reason !== null) throw new Error(reason)

    let response: Response
    try {
      response = await fetch(`${this.url}/${name}/latest`, {
        /**
         * Cancels stalled lookups
         */
        signal: AbortSignal.timeout(Registry.timeout),
      })
    } catch (cause) {
      throw new Error('npm registry is unreachable', { cause })
    }

    if (!response.ok) {
      throw new Error(`Version lookup failed for ${name}`, {
        cause: new Error(`HTTP ${String(response.status)}`),
      })
    }

    let body: unknown
    try {
      body = await response.json()
    } catch (cause) {
      throw new Error(`Invalid manifest for ${name}`, { cause })
    }

    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new Error(`Invalid manifest for ${name}`)
    }

    const manifest = body as Manifest
    if (manifest.version === undefined) {
      throw new Error(`Version is missing for ${name}`)
    }

    if (
      typeof manifest.version !== 'string' ||
      !Registry.semver.test(manifest.version)
    ) {
      throw new Error(`Version is invalid for ${name}`)
    }

    return manifest.version
  }
}
