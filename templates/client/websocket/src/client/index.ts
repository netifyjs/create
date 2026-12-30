import {
  Bootstrap,
  HttpClientCodec,
  HttpObjectAggregator,
  TextWebSocketFrame,
  WebSocketClientProtocolHandler,
  type Channel,
} from '@netifyjs/netify'

import { ChatHandler, type Listener } from '../chat/index.ts'

/**
 * A WebSocket connection to a chat room
 * @class
 */
export class ChatClient {
  /**
   * Biggest upgrade response it reads
   */
  public static readonly maxResponseLength: number = 64 * 1024

  /**
   * Milliseconds to wait for the connection, and then for the upgrade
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
   * Connects and finishes the upgrade
   * @param url ws address of the room
   * @param listener gets each message
   */
  public static async connect(
    url: string,
    listener: Listener,
  ): Promise<ChatClient> {
    const address = new URL(url)
    const chat = new ChatHandler(listener)

    const channel = await new Bootstrap()
      .options({
        /**
         * Turns on TLS for wss addresses
         */
        tls: address.protocol === 'wss:',
        /**
         * Deadline to establish the socket
         */
        connectTimeout: ChatClient.connectTimeout,
      })
      .handler((child: Channel): void => {
        child.pipeline
          .addLast<HttpClientCodec>('codec', new HttpClientCodec())
          .addLast<HttpObjectAggregator>(
            'aggregator',
            new HttpObjectAggregator(ChatClient.maxResponseLength),
          )
          .addLast<WebSocketClientProtocolHandler>(
            'websocket',
            new WebSocketClientProtocolHandler(url),
          )
          .addLast<ChatHandler>('chat', chat)
      })
      .connect({
        hostname: address.hostname,
        port: ChatClient.port(address),
      })

    const deadline = setTimeout((): void => {
      void channel.close()
    }, ChatClient.connectTimeout)

    const error = await chat.ready
    clearTimeout(deadline)
    if (error !== null) throw error

    return new ChatClient(channel)
  }

  /**
   * Port from the address, or the scheme's usual one
   * @param address parsed ws or wss address
   */
  private static port(address: URL): number {
    if (address.port !== '') return Number(address.port)

    return address.protocol === 'wss:' ? 443 : 80
  }

  /**
   * Settles once the connection is gone
   */
  public get closed(): Promise<void> {
    return this.channel.closed
  }

  /**
   * Sends a text message
   * @param text what to say
   */
  public say(text: string): void {
    this.channel.writeAndFlush(new TextWebSocketFrame(text))
  }

  /**
   * Hangs up
   */
  public async close(): Promise<void> {
    await this.channel.close()
  }
}
