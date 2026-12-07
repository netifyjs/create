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
   * Settles once the upgrade is done
   */
  public readonly ready: Promise<undefined>

  /**
   * Where the messages go
   */
  private readonly listener: Listener

  /**
   * Settles ready
   */
  private readonly upgraded: (value: undefined) => void

  /**
   * @param listener where the messages go
   */
  public constructor(listener: Listener) {
    super()

    const { promise, resolve } = Promise.withResolvers<undefined>()
    this.ready = promise
    this.upgraded = resolve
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

    this.upgraded(undefined)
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
