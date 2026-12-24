/**
 * What a project runs on, and the commands that go with it
 * @class
 */
export class Runtime {
  /**
   * Bun, with its own test runner
   */
  public static readonly bun: Runtime = new Runtime(
    'bun',
    'Bun',
    'installs with bun',
    'bun',
    'bunx',
    new Map<string, string>(),
  )

  /**
   * Node.js, with Vitest for the tests
   */
  public static readonly node: Runtime = new Runtime(
    'node',
    'Node.js',
    'installs with npm',
    'npm',
    'npx',
    new Map<string, string>([
      ["'bun:test'", "'vitest'"],
      [
        '"types": ["bun"]',
        '"types": ["node"],\n    "erasableSyntaxOnly": true',
      ],
    ]),
  )

  /**
   * Both of them
   */
  public static readonly all: readonly Runtime[] = [Runtime.bun, Runtime.node]

  /**
   * Folder name under runtimes, and what --runtime takes
   */
  public readonly name: 'bun' | 'node'

  /**
   * Shown in the picker
   */
  public readonly title: string

  /**
   * Shown next to the highlighted entry
   */
  public readonly hint: string

  /**
   * Program that installs packages and runs scripts
   */
  public readonly manager: string

  /**
   * Program that runs a package straight from npm
   */
  public readonly runner: string

  /**
   * Text in the starters and what it becomes
   */
  private readonly swaps: ReadonlyMap<string, string>

  /**
   * @param name folder and flag value
   * @param title picker label
   * @param hint picker detail
   * @param manager installs packages and runs scripts
   * @param runner runs a package straight from npm
   * @param swaps text in the starters and what it becomes
   */
  private constructor(
    name: 'bun' | 'node',
    title: string,
    hint: string,
    manager: string,
    runner: string,
    swaps: ReadonlyMap<string, string>,
  ) {
    this.name = name
    this.title = title
    this.hint = hint
    this.manager = manager
    this.runner = runner
    this.swaps = swaps
  }

  /**
   * Finds a runtime by name, or null
   * @param name what was asked for
   */
  public static named(name: string): Runtime | null {
    return (
      Runtime.all.find((runtime: Runtime): boolean => runtime.name === name) ??
      null
    )
  }

  /**
   * The runtime somebody started this with
   * @param agent user agent of their package manager
   */
  public static current(
    agent: string | undefined = process.env['npm_config_user_agent'],
  ): Runtime {
    if (agent === undefined) {
      return 'bun' in process.versions ? Runtime.bun : Runtime.node
    }

    return agent.startsWith('bun/') ? Runtime.bun : Runtime.node
  }

  /**
   * Fits a starter file to this runtime
   * @param text contents of the file
   */
  public adapt(text: string): string {
    let adapted = text
    for (const [from, to] of this.swaps) {
      adapted = adapted.replaceAll(from, to)
    }

    return adapted
  }
}
