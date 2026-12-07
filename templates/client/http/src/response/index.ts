import {
  FullHttpResponse,
  InboundHandlerAdapter,
  type HandlerContext,
} from '@netifyjs/netify'

/**
 * What came back for a request
 */
export type ApiReply = {
  /**
   * HTTP status code
   */
  readonly status: number
  /**
   * Body as text
   */
  readonly body: string
}

/**
 * Matches each response to the oldest request still waiting
 * @class
 */
export class ResponseHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Requests still waiting, oldest first
   */
  private readonly waiting: PromiseWithResolvers<ApiReply>[]

  /**
   * Starts with nothing pending
   */
  public constructor() {
    super()

    this.waiting = []
  }

  /**
   * Adds a request to the queue
   */
  public expect(): Promise<ApiReply> {
    const reply = Promise.withResolvers<ApiReply>()
    this.waiting.push(reply)

    return reply.promise
  }

  /**
   * Settles the oldest request
   * @param context the connection
   * @param message the aggregated response
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof FullHttpResponse)) return

    this.waiting.shift()?.resolve({
      status: message.status.code,
      body: message.content.toString(),
    })
  }

  /**
   * Fails anything still waiting
   * @param context the connection
   */
  public override channelInactive(context: HandlerContext): void {
    for (const reply of this.waiting.splice(0)) {
      reply.reject(new Error('Connection closed'))
    }

    context.fireChannelInactive()
  }
}
