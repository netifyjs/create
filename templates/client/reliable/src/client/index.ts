import {
  ReliableBootstrap,
  type DatagramChannel,
  type ReliablePeer,
} from '@netifyjs/netify'

import { GameHandler, type Listener } from '../game/index.ts'

/**
 * A reliable UDP connection to a game server
 * @class
 */
export class GameClient {
  /**
   * Milliseconds of silence before dropping the server
   */
  public static readonly peerTimeout: number = 10_000

  /**
   * Biggest message accepted from the server
   */
  public static readonly maxMessageSize: number = 64 * 1024

  /**
   * The socket
   */
  private readonly channel: DatagramChannel

  /**
   * The server
   */
  private readonly peer: ReliablePeer

  /**
   * Watches for the server going away
   */
  private readonly game: GameHandler

  /**
   * @param channel the socket
   * @param peer the server
   * @param game watches for the server going away
   */
  private constructor(
    channel: DatagramChannel,
    peer: ReliablePeer,
    game: GameHandler,
  ) {
    this.channel = channel
    this.peer = peer
    this.game = game
  }

  /**
   * Connects and finishes the handshake
   * @param hostname where the server is
   * @param port its port
   * @param listener gets each message
   */
  public static async connect(
    hostname: string,
    port: number,
    listener: Listener,
  ): Promise<GameClient> {
    const game = new GameHandler(listener)

    const { channel, peer } = await new ReliableBootstrap()
      .options({
        /**
         * Delivery lanes shared with the server
         */
        lanes: GameHandler.lanes,
        /**
         * Silence before dropping the server
         */
        timeout: GameClient.peerTimeout,
        /**
         * Largest assembled message accepted
         */
        maxMessageSize: GameClient.maxMessageSize,
      })
      .handler((child: DatagramChannel): void => {
        child.pipeline.addLast<GameHandler>('game', game)
      })
      .connect({ hostname, port })

    return new GameClient(channel, peer, game)
  }

  /**
   * Settles once the server is gone
   */
  public get closed(): Promise<undefined> {
    return this.game.gone
  }

  /**
   * Sends a chat line
   * @param text what to say
   */
  public say(text: string): void {
    this.peer.send(GameHandler.chat, text)
  }

  /**
   * Sends where the player is
   * @param x across
   * @param y down
   */
  public move(x: number, y: number): void {
    this.peer.send(GameHandler.position, `${String(x)},${String(y)}`)
  }

  /**
   * Hangs up and closes the socket
   */
  public async close(): Promise<void> {
    this.peer.close()
    await this.channel.close()
  }
}
