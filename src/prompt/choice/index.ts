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
