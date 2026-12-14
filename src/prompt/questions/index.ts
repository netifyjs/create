import {
  ConfirmPrompt,
  MultiSelectPrompt,
  SelectPrompt,
  TextPrompt,
} from '@clack/core'
import { styleText } from 'node:util'

import { type Choice } from '../choice/index.ts'
import { type Palette } from '../palette/index.ts'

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
                  ? `${palette.strong('●')} ${choice.label}${palette.hint<T>(choice)}`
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
                  ? `${box} ${choice.label}${palette.hint<T>(choice)}`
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
