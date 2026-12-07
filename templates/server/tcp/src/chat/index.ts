import {
  ChannelGroup,
  ShutdownEvent,
  SimpleInboundHandler,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * Passes each line on to everyone else in the room
 * @class
 */
export class ChatHandler extends SimpleInboundHandler<string> {
  /**
   * Everyone connected
   */
  private readonly room: ChannelGroup

  /**
   * @param room where they're chatting
   */
  public constructor(room: ChannelGroup) {
    super()

    this.room = room
  }

  /**
   * Adds the newcomer to the room
   * @param context where this handler sits
   */
  public override channelActive(context: HandlerContext): void {
    this.room.add(context.channel)
  }

  /**
   * Says goodbye and hangs up once the server starts shutting down
   * @param context where this handler sits
   * @param event whatever was fired
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (!(event instanceof ShutdownEvent)) {
      context.fireUserEventTriggered(event)
      return
    }

    context.writeAndFlush('Server is shutting down\n')
    void context.close()
  }

  /**
   * Takes strings
   * @param message what came in
   */
  protected override accepts(message: unknown): message is string {
    return typeof message === 'string'
  }

  /**
   * Sends the line to everyone but the sender
   * @param context where this handler sits
   * @param line one line of text
   */
  protected override messageReceived(
    context: HandlerContext,
    line: string,
  ): void {
    const relayed = `[#${String(context.channel.id)}] ${line}\n`

    this.room.writeAndFlush(relayed, ChannelGroup.except(context.channel))
  }
}
