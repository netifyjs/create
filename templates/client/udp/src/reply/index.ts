import {
  DatagramPacket,
  InboundHandlerAdapter,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * Gets the text of each reply
 */
export type Listener = (text: string) => void

/**
 * Hands every datagram from the server to a listener
 * @class
 */
export class ReplyHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Where the replies go
   */
  private readonly listener: Listener

  /**
   * @param listener where the replies go
   */
  public constructor(listener: Listener) {
    super()

    this.listener = listener
  }

  /**
   * Passes a reply on as text
   * @param context the socket
   * @param message a datagram
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (message instanceof DatagramPacket) {
      this.listener(message.content.toString())
    }
  }
}
