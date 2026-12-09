import {
  Bootstrap,
  FullHttpRequest,
  HttpClientCodec,
  HttpMethod,
  HttpObjectAggregator,
  type Channel,
} from '@netifyjs/netify'

import { type ApiReply, ResponseHandler } from '../response/index.ts'

/**
 * A keep-alive connection to an HTTP API
 * @class
 */
export class ApiClient {
  /**
   * Biggest response body it reads
   */
  public static readonly maxBodyLength: number = 1024 * 1024

  /**
   * Milliseconds to wait for the connection
   */
  public static readonly connectTimeout: number = 10_000

  /**
   * The connection
   */
  private readonly channel: Channel

  /**
   * Matches the responses up
   */
  private readonly responses: ResponseHandler

  /**
   * Goes in the Host header
   */
  private readonly host: string

  /**
   * @param channel the connection
   * @param responses matches the responses up
   * @param host value for the Host header
   */
  private constructor(
    channel: Channel,
    responses: ResponseHandler,
    host: string,
  ) {
    this.channel = channel
    this.responses = responses
    this.host = host
  }

  /**
   * Connects to an API
   * @param hostname where it is
   * @param port its port
   */
  public static async connect(
    hostname: string,
    port: number,
  ): Promise<ApiClient> {
    const responses = new ResponseHandler()

    const channel = await new Bootstrap()
      .options({
        /**
         * Deadline to establish the socket
         */
        connectTimeout: ApiClient.connectTimeout,
      })
      .handler((child: Channel): void => {
        child.pipeline
          .addLast<HttpClientCodec>('codec', new HttpClientCodec())
          .addLast<HttpObjectAggregator>(
            'aggregator',
            new HttpObjectAggregator(ApiClient.maxBodyLength),
          )
          .addLast<ResponseHandler>('responses', responses)
      })
      .connect({ hostname, port })

    return new ApiClient(channel, responses, `${hostname}:${String(port)}`)
  }

  /**
   * Sends a GET and waits for the answer
   * @param path what to fetch
   */
  public get(path: string): Promise<ApiReply> {
    const request = new FullHttpRequest(HttpMethod.GET, path)
    request.headers.set('Host', this.host)

    const reply = this.responses.expect()
    this.channel.writeAndFlush(request)
    return reply
  }

  /**
   * Hangs up
   */
  public async close(): Promise<void> {
    await this.channel.close()
  }
}
