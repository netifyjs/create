import { afterEach, expect, test } from 'bun:test'

import {
  LineBasedFrameDecoder,
  ServerBootstrap,
  SimpleInboundHandler,
  StringDecoder,
  StringEncoder,
  type Channel,
  type HandlerContext,
  type ServerChannel,
} from '@netifyjs/netify'

import { ChatClient } from '../../src/client/index.ts'

/**
 * Answers each line, and hangs up on bye
 * @class
 */
class EchoHandler extends SimpleInboundHandler<string> {
  /**
   * Takes strings
   * @param message whatever the decoder passed on
   */
  protected override accepts(message: unknown): message is string {
    return typeof message === 'string'
  }

  /**
   * Echoes the line back
   * @param context the connection
   * @param line what the client said
   */
  protected override messageReceived(
    context: HandlerContext,
    line: string,
  ): void {
    context.writeAndFlush(`you said ${line}\n`)
    if (line === 'bye') void context.close()
  }
}

const servers: ServerChannel[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: ServerChannel): Promise<void> => server.close()),
  )
})

test('sends lines, hears the answers and notices the server hang up', async (): Promise<void> => {
  const server = await new ServerBootstrap()
    .childHandler((channel: Channel): void => {
      channel.pipeline
        .addLast<LineBasedFrameDecoder>(
          'framer',
          new LineBasedFrameDecoder({ maxLength: 1024 }),
        )
        .addLast<StringDecoder>('decoder', new StringDecoder())
        .addLast<StringEncoder>('encoder', new StringEncoder())
        .addLast<EchoHandler>('echo', new EchoHandler())
    })
    .bind({ hostname: '127.0.0.1', port: 0 })
  servers.push(server)
  const heard: string[] = []

  const client = await ChatClient.connect(
    '127.0.0.1',
    server.port,
    (line: string): void => {
      heard.push(line)
    },
  )
  client.say('hello')
  client.say('bye')
  await client.closed

  expect<string[]>(heard).toEqual(['you said hello', 'you said bye'])
})
