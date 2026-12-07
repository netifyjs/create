import {
  DatagramPacket,
  InboundHandlerAdapter,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * Sends each packet back to whoever sent it
 * @class
 */
export class EchoHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Queues the reply
   * @param context where the reply goes
   * @param message a packet
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof DatagramPacket)) return

    context.write(message.reply(message.content))
  }

  /**
   * Sends every reply from the burst in one go
   * @param context where the replies go
   */
  public override channelReadComplete(context: HandlerContext): void {
    context.flush()
  }
}
