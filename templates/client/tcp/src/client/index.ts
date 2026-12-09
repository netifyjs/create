import {
  Bootstrap,
  LineBasedFrameDecoder,
  StringDecoder,
  StringEncoder,
  type Channel,
} from '@netifyjs/netify'

import { ChatHandler, type Listener } from '../chat/index.ts'

/**
 * A connection to a line based chat room
 * @class
 */
export class ChatClient {
  /**
   * Longest line it accepts
   */
  public static readonly maxLineLength: number = 1024

  /**
   * Milliseconds to wait for the connection
   */
  public static readonly connectTimeout: number = 10_000

  /**
   * The connection
   */
  private readonly channel: Channel

  /**
   * @param channel the connection
   */
  private constructor(channel: Channel) {
    this.channel = channel
  }

  /**
   * Connects to a chat server
   * @param hostname where the server is
   * @param port its port
   * @param listener gets each line from the room
   */
  public static async connect(
    hostname: string,
    port: number,
    listener: Listener,
  ): Promise<ChatClient> {
    const channel = await new Bootstrap()
      .options({
        /**
         * Deadline to establish the socket
         */
        connectTimeout: ChatClient.connectTimeout,
      })
      .handler((child: Channel): void => {
        child.pipeline
          .addLast<LineBasedFrameDecoder>(
            'framer',
            new LineBasedFrameDecoder({
              maxLength: ChatClient.maxLineLength,
            }),
          )
          .addLast<StringDecoder>('decoder', new StringDecoder())
          .addLast<StringEncoder>('encoder', new StringEncoder())
          .addLast<ChatHandler>('chat', new ChatHandler(listener))
      })
      .connect({ hostname, port })

    return new ChatClient(channel)
  }

  /**
   * Settles once the connection is gone
   */
  public get closed(): Promise<void> {
    return this.channel.closed
  }

  /**
   * Sends a line to the room
   * @param line what to say
   */
  public say(line: string): void {
    this.channel.writeAndFlush(`${line}\n`)
  }

  /**
   * Hangs up
   */
  public async close(): Promise<void> {
    await this.channel.close()
  }
}
