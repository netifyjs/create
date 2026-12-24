import { cancel, isCancel } from '@clack/prompts'

import { Feature } from '../../feature/extra/index.ts'
import { type Choice } from '../../prompt/choice/index.ts'
import { type Prompts } from '../../prompt/questions/index.ts'
import { Runtime } from '../../runtime/index.ts'
import { type Kind } from '../../template/kind/index.ts'
import { Template } from '../../template/starter/index.ts'
import { type CliOptions } from '../options/index.ts'

/**
 * Resolves answers from flags or interactive prompts
 * @class
 */
export class CliInterview {
  /**
   * Parsed flags and arguments
   */
  private readonly options: CliOptions

  /**
   * Whether someone is there to answer prompts
   */
  private readonly interactive: boolean

  /**
   * Asks the questions
   */
  private readonly prompts: Prompts

  /**
   * Folder offered by default
   */
  private readonly defaultDirectory: string

  /**
   * @param options parsed flags and arguments
   * @param interactive whether prompts can be shown
   * @param prompts asks the questions
   * @param defaultDirectory folder offered by default
   */
  public constructor(
    options: CliOptions,
    interactive: boolean,
    prompts: Prompts,
    defaultDirectory: string,
  ) {
    this.options = options
    this.interactive = interactive
    this.prompts = prompts
    this.defaultDirectory = defaultDirectory
  }

  /**
   * Takes the folder from the arguments, or asks
   */
  public async directory(): Promise<string> {
    if (this.options.directory !== null) return this.options.directory
    if (!this.interactive) throw new Error('Folder is missing')

    const answer = await this.prompts.text(
      'Where should the project go?',
      this.defaultDirectory,
    )
    return CliInterview.answered<string>(answer)
  }

  /**
   * Takes the side from the flag, or asks
   */
  public async kind(): Promise<Kind> {
    const asked = this.options.kind
    if (asked !== null) {
      const kind = Template.kind(asked)
      if (kind === null) throw new Error('Kind is unknown')

      return kind
    }

    if (this.options.template !== null || !this.interactive) return 'server'

    const answer = await this.prompts.select<Kind>(
      'Server or client?',
      Template.kinds.map((kind: Kind): Choice<Kind> => ({
        /**
         * What the answer comes back as
         */
        value: kind,
        /**
         * Shown in the list
         */
        label: kind === 'server' ? 'Server' : 'Client',
        /**
         * Shown next to the highlighted entry
         */
        hint: kind === 'server' ? 'takes connections' : 'connects to one',
      })),
    )
    return CliInterview.answered<Kind>(answer)
  }

  /**
   * Takes the runtime from the flag, or asks
   */
  public async runtime(): Promise<Runtime> {
    const asked = this.options.runtime
    if (asked !== null) {
      const runtime = Runtime.named(asked)
      if (runtime === null) throw new Error('Runtime is unknown')

      return runtime
    }

    const current = Runtime.current()
    if (!this.interactive) return current

    const others = Runtime.all.filter(
      (runtime: Runtime): boolean => runtime !== current,
    )
    const answer = await this.prompts.select<Runtime>(
      'Bun or Node.js?',
      [current, ...others].map((runtime: Runtime): Choice<Runtime> => ({
        /**
         * What the answer comes back as
         */
        value: runtime,
        /**
         * Shown in the list
         */
        label: runtime.title,
        /**
         * Shown next to the highlighted entry
         */
        hint: runtime.hint,
      })),
    )
    return CliInterview.answered<Runtime>(answer)
  }

  /**
   * Takes the starter from the flag, or asks for one
   * @param kind server or client
   */
  public async template(kind: Kind): Promise<Template> {
    const asked = this.options.template
    if (asked !== null) {
      const template = Template.named(kind, asked)
      if (template === null) throw new Error('Template is unknown')

      return template
    }

    if (!this.interactive) throw new Error('Template is missing')

    const answer = await this.prompts.select<string>(
      'Which starter?',
      Template.list(kind).map((template: Template): Choice<string> => ({
        /**
         * What the answer comes back as
         */
        value: template.name,
        /**
         * Shown in the list
         */
        label: template.title,
        /**
         * Shown next to the highlighted entry
         */
        hint: template.hint,
      })),
    )

    const template = Template.named(kind, CliInterview.answered<string>(answer))
    if (template === null) throw new Error('Template is unknown')

    return template
  }

  /**
   * Takes features from the flags, or asks which to keep
   */
  public async features(): Promise<Feature[]> {
    const flags = this.options.features
    if (flags.size > 0 || !this.interactive) {
      return Feature.all.filter(
        (feature: Feature): boolean => flags.get(feature.name) ?? true,
      )
    }

    const answer = await this.prompts.multiselect<string>(
      'Which extras?',
      Feature.all.map((feature: Feature): Choice<string> => ({
        /**
         * What the answer comes back as
         */
        value: feature.name,
        /**
         * Shown in the list
         */
        label: feature.title,
        /**
         * Shown next to the highlighted entry
         */
        hint: feature.hint,
      })),
      Feature.all.map((feature: Feature): string => feature.name),
    )

    const names = CliInterview.answered<string[]>(answer)
    return Feature.all.filter((feature: Feature): boolean =>
      names.includes(feature.name),
    )
  }

  /**
   * Takes a yes or no from its flag, or asks
   * @param flag what the flag said, or null
   * @param question what to ask
   */
  public async confirm(
    flag: boolean | null,
    question: string,
  ): Promise<boolean> {
    if (flag !== null) return flag
    if (!this.interactive) return true

    const answer = await this.prompts.confirm(question)
    return CliInterview.answered<boolean>(answer)
  }

  /**
   * Stops if a prompt was cancelled
   * @param answer what the prompt gave back
   */
  private static answered<T>(answer: T | symbol | undefined): T {
    if (answer === undefined) throw new Error('Answer is missing')
    if (!isCancel(answer)) return answer as T

    cancel('Nothing was created')
    process.exit(1)
  }
}
