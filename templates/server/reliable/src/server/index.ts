import {
  ReliableBootstrap,
  type DatagramChannel,
  type ReliablePeer,
  type ReliableServer,
} from '@netifyjs/netify'

import { GameHandler } from '../game/index.ts'

/**
 * A game server over reliable UDP, with a chat lane and a position lane
 * @class
 */
export class GameServer {
  /**
   * Peers allowed at once
   */
  public static readonly maxPeers: number = 1024

  /**
   * Peers allowed from one IP
   */
  public static readonly maxPeersPerAddress: number = 16

  /**
   * Milliseconds of silence before dropping a peer
   */
  public static readonly peerTimeout: number = 10_000

  /**
   * Biggest message a player may send
   */
  public static readonly maxMessageSize: number = 64 * 1024

  /**
   * The bound socket and its reliable handler
   */
  private readonly server: ReliableServer

  /**
   * Everyone playing
   */
  private readonly players: Map<ReliablePeer, number>

  /**
   * @param server the bound socket
   * @param players everyone playing
   */
  private constructor(
    server: ReliableServer,
    players: Map<ReliablePeer, number>,
  ) {
    this.server = server
    this.players = players
  }

  /**
   * Starts listening
   * @param port where to listen, 0 for any free port
   */
  public static async start(port: number): Promise<GameServer> {
    const players = new Map<ReliablePeer, number>()

    const server = await new ReliableBootstrap()
      .options({
        /**
         * Delivery lanes shared with clients
         */
        lanes: GameHandler.lanes,
        /**
         * Cap on connected peers
         */
        maxPeers: GameServer.maxPeers,
        /**
         * Cap on peers from one IP
         */
        maxPeersPerAddress: GameServer.maxPeersPerAddress,
        /**
         * Silence before dropping a peer
         */
        timeout: GameServer.peerTimeout,
        /**
         * Largest assembled message accepted
         */
        maxMessageSize: GameServer.maxMessageSize,
      })
      .handler((channel: DatagramChannel): void => {
        channel.pipeline.addLast<GameHandler>('game', new GameHandler(players))
      })
      .bind({ port })

    return new GameServer(server, players)
  }

  /**
   * Port it's listening on
   */
  public get port(): number {
    return this.server.channel.localAddress.port
  }

  /**
   * How many people are playing
   */
  public get playing(): number {
    return this.players.size
  }

  /**
   * Hangs up on everyone and closes the socket
   */
  public async stop(): Promise<void> {
    await this.server.channel.close()
  }
}
