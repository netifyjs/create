/**
 * What the command line asked for
 */
export type CliOptions = {
  /**
   * Folder to create, or null
   */
  readonly directory: string | null
  /**
   * Server or client, or null
   */
  readonly kind: string | null
  /**
   * Bun or Node.js, or null
   */
  readonly runtime: string | null
  /**
   * Starter name, or null
   */
  readonly template: string | null
  /**
   * Features switched on or off by flag, by name
   */
  readonly features: ReadonlyMap<string, boolean>
  /**
   * Whether to install packages, or null
   */
  readonly install: boolean | null
  /**
   * Whether to start a git repository, or null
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
