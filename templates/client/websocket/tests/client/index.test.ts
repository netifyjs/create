import { afterEach, expect, test } from 'bun:test'

import {
  InboundHandlerAdapter,
  TextWebSocketFrame,
  WebSocketBootstrap,
  type HandlerContext,
  type WebSocketChannel,
  type WebSocketServer,
} from '@netifyjs/netify'

import { ChatClient } from '../../src/client/index.ts'

/**
 * Answers each message, and hangs up on bye
 * @class
 */
class EchoHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Echoes the message back
   * @param context the connection
   * @param message a frame from the client
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof TextWebSocketFrame)) return

    const text = message.text()
    context.writeAndFlush(`you said ${text}`)
    if (text === 'bye') void context.close()
  }
}

const servers: WebSocketServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: WebSocketServer): Promise<void> => server.close()),
  )
})

test('upgrades, sends messages, hears the answers and notices the close', async (): Promise<void> => {
  const server = await new WebSocketBootstrap()
    .options({ path: '/chat' })
    .childHandler((channel: WebSocketChannel): void => {
      channel.pipeline.addLast<EchoHandler>('echo', new EchoHandler())
    })
    .bind({ hostname: '127.0.0.1', port: 0 })
  servers.push(server)
  const heard: string[] = []

  const client = await ChatClient.connect(
    `ws://127.0.0.1:${String(server.port)}/chat`,
    (text: string): void => {
      heard.push(text)
    },
  )
  client.say('hello')
  client.say('bye')
  await client.closed

  expect<string[]>(heard).toEqual(['you said hello', 'you said bye'])
})
