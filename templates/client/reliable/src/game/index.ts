import {
  InboundHandlerAdapter,
  PeerDisconnected,
  ReliableMessage,
  type HandlerContext,
  type LaneOptions,
} from '@netifyjs/netify'

/**
 * Gets the text of each message
 */
export type Listener = (text: string) => void

/**
 * Hands every message from the server to a listener
 * @class
 */
export class GameHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Lane for chat, nothing lost and in order
   */
  public static readonly chat: number = 0

  /**
   * Lane for positions, only the newest counts
   */
  public static readonly position: number = 1

  /**
   * Both lanes, in the order the server lists them
   */
  public static readonly lanes: readonly LaneOptions[] = [
    { delivery: 'reliable-ordered' },
    { delivery: 'unreliable-sequenced' },
  ]

  /**
   * Settles once the server is gone
   */
  public readonly gone: Promise<undefined>

  /**
   * Where the messages go
   */
  private readonly listener: Listener

  /**
   * Settles gone
   */
  private readonly lost: (value: undefined) => void

  /**
   * @param listener where the messages go
   */
  public constructor(listener: Listener) {
    super()

    const { promise, resolve } = Promise.withResolvers<undefined>()
    this.gone = promise
    this.lost = resolve
    this.listener = listener
  }

  /**
   * Passes a message on as text
   * @param context the socket
   * @param message whatever the server sent
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (message instanceof ReliableMessage) {
      this.listener(message.content.toString())
    }
  }

  /**
   * Notices the server hanging up
   * @param context the socket
   * @param event the user event
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (!(event instanceof PeerDisconnected)) {
      context.fireUserEventTriggered(event)
      return
    }

    this.lost(undefined)
  }
}
