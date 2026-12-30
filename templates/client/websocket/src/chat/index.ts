import {
  InboundHandlerAdapter,
  TextWebSocketFrame,
  WebSocketHandshakeComplete,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * Gets the text of each message
 */
export type Listener = (text: string) => void

/**
 * Waits for the upgrade, then hands every text frame to a listener
 * @class
 */
export class ChatHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Settles once the upgrade is done, with the error if it failed
   */
  public readonly ready: Promise<Error | null>

  /**
   * Where the messages go
   */
  private readonly listener: Listener

  /**
   * Settles ready
   */
  private readonly settle: (error: Error | null) => void

  /**
   * Whether the upgrade is still going
   */
  private isWaiting: boolean

  /**
   * @param listener where the messages go
   */
  public constructor(listener: Listener) {
    super()

    const { promise, resolve } = Promise.withResolvers<Error | null>()
    this.ready = promise
    this.settle = resolve
    this.isWaiting = true
    this.listener = listener
  }

  /**
   * Notices the end of the upgrade
   * @param context the connection
   * @param event the user event
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (!(event instanceof WebSocketHandshakeComplete)) {
      context.fireUserEventTriggered(event)
      return
    }

    this.isWaiting = false
    this.settle(null)
  }

  /**
   * Notices a server that hangs up early
   * @param context the connection
   */
  public override channelInactive(context: HandlerContext): void {
    queueMicrotask((): void => {
      this.settle(new Error('Connection closed'))
    })

    context.fireChannelInactive()
  }

  /**
   * Notices a server that refuses the upgrade
   * @param context the connection
   * @param error what went wrong
   */
  public override exceptionCaught(
    context: HandlerContext,
    error: unknown,
  ): void {
    if (!this.isWaiting) {
      context.fireExceptionCaught(error)
      return
    }

    this.settle(error instanceof Error ? error : new Error(String(error)))
  }

  /**
   * Passes a text frame on
   * @param context the connection
   * @param message a frame from the server
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (message instanceof TextWebSocketFrame) this.listener(message.text())
  }
}
