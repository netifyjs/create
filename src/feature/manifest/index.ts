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
