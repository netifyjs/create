import {
  type ConsoleLogger,
  FullHttpRequest,
  HttpMethod,
  InboundHandlerAdapter,
  ShutdownEvent,
  type HandlerContext,
} from '@netifyjs/netify'

import { Reply } from '../reply/index.ts'

/**
 * Answers the API's routes
 * @class
 */
export class ApiHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Where bad requests get reported
   */
  private readonly logger: ConsoleLogger

  /**
   * When the server started
   */
  private readonly started: number

  /**
   * @param logger where bad requests get reported
   */
  public constructor(logger: ConsoleLogger) {
    super()

    this.logger = logger
    this.started = performance.now()
  }

  /**
   * Routes a request and sends the response
   * @param context where the response goes
   * @param message the whole request
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof FullHttpRequest)) return

    const reply = this.route(message)
    context.writeAndFlush(reply.toResponse(message.isKeepAlive()))

    if (!message.isKeepAlive()) void context.close()
  }

  /**
   * Closes the connection once the server starts shutting down
   * @param context the connection
   * @param event whatever was fired
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (!(event instanceof ShutdownEvent)) {
      context.fireUserEventTriggered(event)
      return
    }

    void context.close()
  }

  /**
   * Drops the connection on a bad request
   * @param context the connection
   * @param error what went wrong
   */
  public override exceptionCaught(
    context: HandlerContext,
    error: unknown,
  ): void {
    this.logger.warn({ err: error }, 'Bad request')
    void context.close()
  }

  /**
   * Picks the response for a request
   * @param request the whole request
   */
  private route(request: FullHttpRequest): Reply {
    const path = new URL(request.uri, 'http://localhost').pathname
    if (request.method !== HttpMethod.GET) return Reply.notFound()

    switch (path) {
      case '/':
        return Reply.ok({ hello: 'netify' })
      case '/health':
        return Reply.ok({
          status: 'ok',
          uptime: Math.round((performance.now() - this.started) / 1000),
        })
      default:
        return Reply.notFound()
    }
  }
}
