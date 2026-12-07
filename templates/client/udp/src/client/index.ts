import {
  DatagramBootstrap,
  DatagramPacket,
  type DatagramChannel,
} from '@netifyjs/netify'

import { type Listener, ReplyHandler } from '../reply/index.ts'

/**
 * A UDP socket tied to one server
 * @class
 */
export class EchoClient {
  /**
   * The socket
   */
  private readonly channel: DatagramChannel

  /**
   * @param channel the socket
   */
  private constructor(channel: DatagramChannel) {
    this.channel = channel
  }

  /**
   * Opens a socket aimed at a server
   * @param hostname where the server is
   * @param port its port
   * @param listener gets each reply
   */
  public static async connect(
    hostname: string,
    port: number,
    listener: Listener,
  ): Promise<EchoClient> {
    const channel = await new DatagramBootstrap()
      .handler((child: DatagramChannel): void => {
        child.pipeline.addLast<ReplyHandler>(
          'reply',
          new ReplyHandler(listener),
        )
      })
      .connect({ remoteHostname: hostname, remotePort: port })

    return new EchoClient(channel)
  }

  /**
   * Sends one datagram
   * @param text what goes in it
   */
  public send(text: string): void {
    this.channel.writeAndFlush(new DatagramPacket(text))
  }

  /**
   * Closes the socket
   */
  public async close(): Promise<void> {
    await this.channel.close()
  }
}
