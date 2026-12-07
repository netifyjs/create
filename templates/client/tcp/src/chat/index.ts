import { SimpleInboundHandler, type HandlerContext } from '@netifyjs/netify'

/**
 * Gets each line the server sends
 */
export type Listener = (line: string) => void

/**
 * Hands every line from the room to a listener
 * @class
 */
export class ChatHandler extends SimpleInboundHandler<string> {
  /**
   * Where the lines go
   */
  private readonly listener: Listener

  /**
   * @param listener where the lines go
   */
  public constructor(listener: Listener) {
    super()

    this.listener = listener
  }

  /**
   * Takes strings
   * @param message whatever the decoder passed on
   */
  protected override accepts(message: unknown): message is string {
    return typeof message === 'string'
  }

  /**
   * Passes a line on
   * @param context the connection
   * @param line one line from the server
   */
  protected override messageReceived(
    context: HandlerContext,
    line: string,
  ): void {
    this.listener(line)
  }
}
