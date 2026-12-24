import { type FeatureTooling } from '../tooling/index.ts'

/**
 * What a feature adds on each runtime
 */
export type FeatureManifest = {
  /**
   * Tools it needs on both
   */
  readonly devDependencies?: Readonly<Record<string, string>>
  /**
   * Extra pieces for Bun
   */
  readonly bun?: FeatureTooling
  /**
   * Extra pieces for Node.js
   */
  readonly node?: FeatureTooling
}
