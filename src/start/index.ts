#!/usr/bin/env node
import { Cli } from '../cli/command/index.ts'

await Cli.main(process.argv.slice(2))
