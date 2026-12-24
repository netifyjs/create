import { afterEach, expect, test } from 'bun:test'
import { setTimeout } from 'node:timers/promises'

import {
  InboundHandlerAdapter,
  PeerConnected,
  ReliableBootstrap,
  ReliableMessage,
  type DatagramChannel,
  type HandlerContext,
  type ReliableServer,
} from '@netifyjs/netify'

import { GameClient } from '../../src/client/index.ts'
import { GameHandler } from '../../src/game/index.ts'

/**
 * Welcomes the client, answers on the same lane and hangs up on bye
 * @class
 */
class EchoHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Answers a message
   * @param context the socket
   * @param message what the client sent
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof ReliableMessage)) return

    const text = message.content.toString()
    message.reply(`lane ${String(message.lane)}: ${text}`)
    if (text === 'bye') message.peer.close()
  }

  /**
   * Greets a new peer
   * @param context the socket
   * @param event the user event
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (event instanceof PeerConnected) event.peer.send(0, 'welcome')
  }
}

const servers: ReliableServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: ReliableServer): Promise<void> => server.channel.close()),
  )
})

test('chats and moves on their lanes and notices the server hang up', async (): Promise<void> => {
  const server = await new ReliableBootstrap()
    .options({ lanes: GameHandler.lanes })
    .handler((channel: DatagramChannel): void => {
      channel.pipeline.addLast<EchoHandler>('echo', new EchoHandler())
    })
    .bind({ hostname: '127.0.0.1', port: 0 })
  servers.push(server)
  const heard: string[] = []

  const client = await GameClient.connect(
    '127.0.0.1',
    server.channel.localAddress.port,
    (text: string): void => {
      heard.push(text)
    },
  )
  client.move(3, 4)
  while (heard.length < 2) await setTimeout(5)
  client.say('bye')
  await client.closed
  await client.close()

  expect<string[]>(heard).toEqual(['welcome', 'lane 1: 3,4', 'lane 0: bye'])
})
