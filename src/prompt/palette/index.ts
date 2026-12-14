import { type State } from '@clack/core'
import { styleText } from 'node:util'

import { type Choice } from '../choice/index.ts'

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
