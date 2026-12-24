/**
 * Scripts and tools for package.json
 */
export type FeatureTooling = {
  /**
   * Scripts it brings
   */
  readonly scripts?: Readonly<Record<string, string>>
  /**
   * Tools it needs
   */
  readonly devDependencies?: Readonly<Record<string, string>>
  /**
   * Step it adds to the check script
   */
  readonly check?: string
}
