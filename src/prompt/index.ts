import {
  ConfirmPrompt,
  MultiSelectPrompt,
  SelectPrompt,
  type State,
  TextPrompt,
} from '@clack/core'
import { styleText } from 'node:util'

/**
 * One entry in a list prompt
 */
export type Choice<T> = {
  /**
   * What the answer comes back as
   */
  readonly value: T
  /**
   * Shown in the list
   */
  readonly label: string
  /**
   * Shown next to it, dimmed
   */
  readonly hint: string | null
}

/**
 * Black and white pieces the prompts are drawn with
 * @class
 */
export class Palette {
  /**
   * Text in the terminal's own colour, for whatever is active
   * @param text what to show
   */
  public strong(text: string): string {
    return styleText('reset', text)
  }

  /**
   * The bar on the left of the question and its marker
   * @param state where the prompt is up to
   * @param message the question
   */
  public header(state: State, message: string): string {
    return `${this.guide()}\n${this.symbol(state)}  ${message}\n`
  }

  /**
   * Marker next to the question
   * @param state where the prompt is up to
   */
  public symbol(state: State): string {
    switch (state) {
      case 'submit':
        return this.guide('◇')
      case 'cancel':
        return styleText('red', '■')
      case 'error':
        return styleText('yellow', '▲')
      default:
        return this.strong('◆')
    }
  }

  /**
   * Rows of a list under the question, with a hint about the keys
   * @param head the question
   * @param rows one line per entry
   * @param keys what the keys do
   */
  public list(head: string, rows: string[], keys: string): string {
    const bar = `${this.strong('│')}  `
    return `${head}${bar}${rows.join(`\n${bar}`)}\n${this.strong('└')}  ${this.dim(keys)}\n`
  }

  /**
   * Hint after an entry, or nothing
   * @param choice the entry
   */
  public hint<T>(choice: Choice<T>): string {
    return choice.hint === null ? '' : ` ${this.dim(`(${choice.hint})`)}`
  }

  /**
   * Grey bar for answered questions
   * @param text what to grey, a bar by default
   */
  public guide(text = '│'): string {
    return styleText('gray', text)
  }

  /**
   * Faded text
   * @param text what to fade
   */
  public dim(text: string): string {
    return styleText('dim', text)
  }

  /**
   * Faded and crossed out text
   * @param text what to cross out
   */
  public struck(text: string): string {
    return styleText(['strikethrough', 'dim'], text)
  }
}

/**
 * Clack prompts drawn in black and white
 * @class
 */
export class Prompts {
  /**
   * Colours and pieces the prompts are drawn with
   */
  private readonly palette: Palette

  /**
   * @param palette colours and pieces to draw with
   */
  public constructor(palette: Palette) {
    this.palette = palette
  }

  /**
   * Asks for a line of text
   * @param message the question
   * @param placeholder shown greyed out and used for an empty answer
   */
  public async text(
    message: string,
    placeholder: string,
  ): Promise<string | symbol | undefined> {
    const palette = this.palette

    return new TextPrompt({
      /**
       * Used for an empty answer
       */
      defaultValue: placeholder,
      /**
       * Draws the question and what's typed so far
       */
      render(this: Omit<TextPrompt, 'prompt'>): string {
        const head = palette.header(this.state, message)

        switch (this.state) {
          case 'submit':
            return `${head}${palette.guide()}  ${palette.dim(this.value ?? '')}`
          case 'cancel':
            return `${head}${palette.guide()}  ${palette.struck(this.userInput)}\n${palette.guide()}`
          default: {
            const typed =
              this.userInput === ''
                ? `${styleText('inverse', placeholder.slice(0, 1))}${palette.dim(placeholder.slice(1))}`
                : this.userInputWithCursor
            return `${head}${palette.strong('│')}  ${typed}\n${palette.strong('└')}\n`
          }
        }
      },
    }).prompt()
  }

  /**
   * Asks for one entry from a list
   * @param message the question
   * @param choices the entries
   */
  public async select<T>(
    message: string,
    choices: readonly Choice<T>[],
  ): Promise<T | symbol | undefined> {
    const palette = this.palette

    return new SelectPrompt<Choice<T>>({
      /**
       * The entries
       */
      options: [...choices],
      /**
       * Draws the question and the list
       */
      render(this: Omit<SelectPrompt<Choice<T>>, 'prompt'>): string {
        const head = palette.header(this.state, message)
        const current = this.options[this.cursor]

        switch (this.state) {
          case 'submit':
            return `${head}${palette.guide()}  ${palette.dim(current?.label ?? '')}`
          case 'cancel':
            return `${head}${palette.guide()}  ${palette.struck(current?.label ?? '')}\n${palette.guide()}`
          default: {
            const rows = this.options.map(
              (choice: Choice<T>, index: number): string =>
                index === this.cursor
                  ? `${palette.strong('●')} ${choice.label}${palette.hint(choice)}`
                  : `${palette.dim('○')} ${palette.dim(choice.label)}`,
            )
            return palette.list(head, rows, '↑/↓ to move, enter to pick')
          }
        }
      },
    }).prompt()
  }

  /**
   * Asks for any number of entries from a list
   * @param message the question
   * @param choices the entries
   * @param initial values ticked to begin with
   */
  public async multiselect<T>(
    message: string,
    choices: readonly Choice<T>[],
    initial: readonly T[],
  ): Promise<T[] | symbol | undefined> {
    const palette = this.palette

    return new MultiSelectPrompt<Choice<T>>({
      /**
       * The entries
       */
      options: choices,
      /**
       * Ticked to begin with
       */
      initialValues: initial,
      /**
       * Lets every box be unticked
       */
      required: false,
      /**
       * Draws the question and the boxes
       */
      render(this: Omit<MultiSelectPrompt<Choice<T>>, 'prompt'>): string {
        const head = palette.header(this.state, message)
        const ticked = this.value ?? []
        const labels = this.options
          .filter((choice: Choice<T>): boolean => ticked.includes(choice.value))
          .map((choice: Choice<T>): string => choice.label)

        switch (this.state) {
          case 'submit':
            return `${head}${palette.guide()}  ${palette.dim(labels.length === 0 ? 'none' : labels.join(', '))}`
          case 'cancel':
            return `${head}${palette.guide()}  ${palette.struck(labels.join(', '))}\n${palette.guide()}`
          default: {
            const rows = this.options.map(
              (choice: Choice<T>, index: number): string => {
                const box = ticked.includes(choice.value)
                  ? palette.strong('◼')
                  : index === this.cursor
                    ? palette.strong('◻')
                    : palette.dim('◻')
                return index === this.cursor
                  ? `${box} ${choice.label}${palette.hint(choice)}`
                  : `${box} ${palette.dim(choice.label)}`
              },
            )
            return palette.list(
              head,
              rows,
              '↑/↓ to move, space to tick, enter to confirm',
            )
          }
        }
      },
    }).prompt()
  }

  /**
   * Asks a yes or no question
   * @param message the question
   */
  public async confirm(message: string): Promise<boolean | symbol | undefined> {
    const palette = this.palette

    return new ConfirmPrompt({
      /**
       * Label for yes
       */
      active: 'Yes',
      /**
       * Label for no
       */
      inactive: 'No',
      /**
       * Starts on yes
       */
      initialValue: true,
      /**
       * Draws the question and the two answers
       */
      render(this: Omit<ConfirmPrompt, 'prompt'>): string {
        const head = palette.header(this.state, message)
        const answer = this.value === true ? 'Yes' : 'No'

        switch (this.state) {
          case 'submit':
            return `${head}${palette.guide()}  ${palette.dim(answer)}`
          case 'cancel':
            return `${head}${palette.guide()}  ${palette.struck(answer)}\n${palette.guide()}`
          default: {
            const yes =
              this.value === true
                ? `${palette.strong('●')} Yes`
                : palette.dim('○ Yes')
            const no =
              this.value === true
                ? palette.dim('○ No')
                : `${palette.strong('●')} No`
            return `${head}${palette.strong('│')}  ${yes} ${palette.dim('/')} ${no}\n${palette.strong('└')}\n`
          }
        }
      },
    }).prompt()
  }
}
