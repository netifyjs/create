import {
  InboundHandlerAdapter,
  ShutdownEvent,
  TextWebSocketFrame,
  WebSocketChannel,
  WebSocketHandshakeComplete,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * Puts each socket in the room and passes its messages on
 * @class
 */
export class ChatHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Topic every socket joins
   */
  public static readonly room: string = 'room'

  /**
   * Joins the room once the socket is up and leaves on shutdown
   * @param context where this handler sits
   * @param event whatever was fired
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (event instanceof ShutdownEvent) {
      void context.close()
      return
    }

    if (
      event instanceof WebSocketHandshakeComplete &&
      context.channel instanceof WebSocketChannel
    ) {
      context.channel.subscribe(ChatHandler.room)
      return
    }

    context.fireUserEventTriggered(event)
  }

  /**
   * Sends a text message to everyone else in the room
   * @param context where this handler sits
   * @param message a frame from the client
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof TextWebSocketFrame)) return
    if (!(context.channel instanceof WebSocketChannel)) return

    const relayed = `[#${String(context.channel.id)}] ${message.text()}`
    context.channel.publish(ChatHandler.room, relayed)
  }
}
