#!/usr/bin/env bun
import { Cli } from './cli/index.ts'

export { Cli, type CliOptions } from './cli/index.ts'
export { Project } from './project/index.ts'
export { Registry } from './registry/index.ts'
export { Template } from './template/index.ts'

if (import.meta.main) await Cli.main(Bun.argv.slice(2))
