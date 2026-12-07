import {
  ChannelGroup,
  LineBasedFrameDecoder,
  ServerBootstrap,
  StringDecoder,
  StringEncoder,
  type Channel,
  type ServerChannel,
} from '@netifyjs/netify'

import { ChatHandler } from '../chat/index.ts'

/**
 * A chat room over TCP, one line per message
 * @class
 */
export class ChatServer {
  /**
   * Longest line a client may send
   */
  public static readonly maxLineLength: number = 1024

  /**
   * The listening socket
   */
  private readonly server: ServerChannel

  /**
   * Everyone connected
   */
  private readonly room: ChannelGroup

  /**
   * @param server the listening socket
   * @param room everyone connected
   */
  private constructor(server: ServerChannel, room: ChannelGroup) {
    this.server = server
    this.room = room
  }

  /**
   * Starts listening
   * @param port where to listen, 0 for any free port
   */
  public static async start(port: number): Promise<ChatServer> {
    const room = new ChannelGroup()

    const server = await new ServerBootstrap()
      .childHandler((channel: Channel): void => {
        channel.pipeline
          .addLast<LineBasedFrameDecoder>(
            'framer',
            new LineBasedFrameDecoder({ maxLength: ChatServer.maxLineLength }),
          )
          .addLast<StringDecoder>('decoder', new StringDecoder())
          .addLast<StringEncoder>('encoder', new StringEncoder())
          .addLast<ChatHandler>('chat', new ChatHandler(room))
      })
      .bind({ port })

    return new ChatServer(server, room)
  }

  /**
   * Port it's listening on
   */
  public get port(): number {
    return this.server.port
  }

  /**
   * How many people are in the room
   */
  public get people(): number {
    return this.room.size
  }

  /**
   * Lets clients finish, then closes everything
   */
  public async stop(): Promise<void> {
    await this.server.shutdownGracefully(5000)
  }
}
