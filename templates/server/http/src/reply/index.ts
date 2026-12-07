import { FullHttpResponse, HttpResponseStatus } from '@netifyjs/netify'

/**
 * A JSON answer the API sends back
 * @class
 */
export class Reply {
  /**
   * Code and phrase
   */
  public readonly status: HttpResponseStatus

  /**
   * Anything JSON can hold
   */
  public readonly body: unknown

  /**
   * @param status code and phrase
   * @param body anything JSON can hold
   */
  private constructor(status: HttpResponseStatus, body: unknown) {
    this.status = status
    this.body = body
  }

  /**
   * A 200 with a body
   * @param body anything JSON can hold
   */
  public static ok(body: unknown): Reply {
    return new Reply(HttpResponseStatus.OK, body)
  }

  /**
   * A 404 for a path nothing answers
   */
  public static notFound(): Reply {
    return new Reply(HttpResponseStatus.NOT_FOUND, { error: 'Not found' })
  }

  /**
   * The HTTP response to send
   * @param keepAlive whether the connection stays open
   */
  public toResponse(keepAlive: boolean): FullHttpResponse {
    const response = new FullHttpResponse(
      this.status,
      `${JSON.stringify(this.body)}\n`,
    )
    response.headers.set('Content-Type', 'application/json; charset=utf-8')
    response.setContentLength(response.content.readableBytes)
    response.setKeepAlive(keepAlive)

    return response
  }
}
