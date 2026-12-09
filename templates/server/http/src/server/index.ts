import {
  ConsoleLogger,
  HttpObjectAggregator,
  HttpServerCodec,
  ServerBootstrap,
  type Channel,
  type ServerChannel,
} from '@netifyjs/netify'

import { ApiHandler } from '../api/index.ts'

/**
 * A small JSON API over HTTP/1.1
 * @class
 */
export class ApiServer {
  /**
   * Biggest request body accepted
   */
  public static readonly maxContentLength: number = 64 * 1024

  /**
   * Open connections allowed at once
   */
  public static readonly maxConnections: number = 10_000

  /**
   * Open connections allowed from one IP
   */
  public static readonly maxConnectionsPerAddress: number = 32

  /**
   * Milliseconds a new connection gets to send its first bytes
   */
  public static readonly firstReadTimeout: number = 10_000

  /**
   * Milliseconds of silence before closing a keep-alive connection
   */
  public static readonly idleTimeout: number = 60_000

  /**
   * Milliseconds given to open connections on shutdown
   */
  public static readonly drainTimeout: number = 5000

  /**
   * The listening socket
   */
  private readonly server: ServerChannel

  /**
   * @param server the listening socket
   */
  private constructor(server: ServerChannel) {
    this.server = server
  }

  /**
   * Starts listening
   * @param port where to listen, 0 for any free port
   */
  public static async start(port: number): Promise<ApiServer> {
    const api = new ApiHandler(new ConsoleLogger())

    const server = await new ServerBootstrap()
      .options({
        /**
         * Cap on open connections
         */
        maxConnections: ApiServer.maxConnections,
        /**
         * Cap on connections from one IP
         */
        maxConnectionsPerAddress: ApiServer.maxConnectionsPerAddress,
      })
      .childOptions({
        /**
         * Deadline for the first bytes on a new connection
         */
        firstReadTimeout: ApiServer.firstReadTimeout,
        /**
         * Silence before closing a keep-alive connection
         */
        idleTimeout: ApiServer.idleTimeout,
      })
      .childHandler((channel: Channel): void => {
        channel.pipeline
          .addLast<HttpServerCodec>('codec', new HttpServerCodec())
          .addLast<HttpObjectAggregator>(
            'aggregator',
            new HttpObjectAggregator(ApiServer.maxContentLength),
          )
          .addLast<ApiHandler>('api', api)
      })
      .bind({ port })

    return new ApiServer(server)
  }

  /**
   * Port it's listening on
   */
  public get port(): number {
    return this.server.port
  }

  /**
   * Stops accepting and lets open requests finish
   * @param timeout milliseconds before remaining connections close
   */
  public async drain(timeout: number = ApiServer.drainTimeout): Promise<void> {
    await this.server.drain({
      /**
       * Milliseconds before remaining connections close
       */
      timeout,
    })
  }
}
