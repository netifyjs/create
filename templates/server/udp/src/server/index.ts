import { DatagramBootstrap, type DatagramChannel } from '@netifyjs/netify'

import { EchoHandler } from '../echo/index.ts'

/**
 * Answers every datagram with the same bytes
 * @class
 */
export class EchoServer {
  /**
   * The bound socket
   */
  private readonly channel: DatagramChannel

  /**
   * @param channel the bound socket
   */
  private constructor(channel: DatagramChannel) {
    this.channel = channel
  }

  /**
   * Binds the socket
   * @param port where to listen, 0 for any free port
   */
  public static async start(port: number): Promise<EchoServer> {
    const channel = await new DatagramBootstrap()
      .handler((child: DatagramChannel): void => {
        child.pipeline.addLast<EchoHandler>('echo', new EchoHandler())
      })
      .bind({ port })

    return new EchoServer(channel)
  }

  /**
   * Port it's bound to
   */
  public get port(): number {
    return this.channel.localAddress.port
  }

  /**
   * Closes the socket
   */
  public async stop(): Promise<void> {
    await this.channel.close()
  }
}
