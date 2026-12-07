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
   * Lets requests finish, then closes everything
   */
  public async stop(): Promise<void> {
    await this.server.shutdownGracefully(5000)
  }
}
