import {
  WebSocketBootstrap,
  type WebSocketChannel,
  type WebSocketServer,
} from '@netifyjs/netify'

import { ChatHandler } from '../chat/index.ts'

/**
 * A chat room over WebSocket
 * @class
 */
export class ChatServer {
  /**
   * Where sockets connect
   */
  public static readonly path: string = '/chat'

  /**
   * Biggest message a client may send
   */
  public static readonly maxPayloadLength: number = 64 * 1024

  /**
   * The listening server
   */
  private readonly server: WebSocketServer

  /**
   * @param server the listening server
   */
  private constructor(server: WebSocketServer) {
    this.server = server
  }

  /**
   * Starts listening
   * @param port where to listen, 0 for any free port
   */
  public static async start(port: number): Promise<ChatServer> {
    const server = await new WebSocketBootstrap()
      .options({
        /**
         * Upgrade path
         */
        path: ChatServer.path,
        /**
         * Largest frame accepted
         */
        maxPayloadLength: ChatServer.maxPayloadLength,
      })
      .childHandler((channel: WebSocketChannel): void => {
        channel.pipeline.addLast<ChatHandler>('chat', new ChatHandler())
      })
      .bind({ port })

    return new ChatServer(server)
  }

  /**
   * Port it's listening on
   */
  public get port(): number {
    return this.server.port
  }

  /**
   * Address a browser connects to
   */
  public get url(): string {
    return `ws://localhost:${String(this.port)}${ChatServer.path}`
  }

  /**
   * How many people are in the room
   */
  public get people(): number {
    return this.server.subscriberCount(ChatHandler.room)
  }

  /**
   * Lets clients finish, then closes everything
   */
  public async stop(): Promise<void> {
    await this.server.shutdownGracefully(5000)
  }
}
