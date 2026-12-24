import { afterEach, expect, test } from 'bun:test'
import { setTimeout } from 'node:timers/promises'

import {
  InboundHandlerAdapter,
  ReliableBootstrap,
  ReliableMessage,
  type DatagramChannel,
  type HandlerContext,
  type ReliableClient,
} from '@netifyjs/netify'

import { GameHandler } from '../../src/game/index.ts'
import { GameServer } from '../../src/server/index.ts'

/**
 * Keeps every line a player hears, one list per lane
 * @class
 */
class Inbox extends InboundHandlerAdapter<unknown> {
  /**
   * What came in on each lane
   */
  public readonly heard: Map<number, string[]>

  /**
   * Starts with nothing heard
   */
  public constructor() {
    super()

    this.heard = new Map<number, string[]>()
  }

  /**
   * Notes the message down
   * @param context where this handler sits
   * @param message whatever came in
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof ReliableMessage)) return

    const lane = this.heard.get(message.lane) ?? []
    lane.push(message.content.toString())
    this.heard.set(message.lane, lane)
  }
}

/**
 * A test player on its own reliable UDP client
 * @class
 */
class Player {
  /**
   * The connected client
   */
  private readonly client: ReliableClient

  /**
   * Everything it has heard
   */
  private readonly inbox: Inbox

  /**
   * @param client the connected client
   * @param inbox everything it has heard
   */
  private constructor(client: ReliableClient, inbox: Inbox) {
    this.client = client
    this.inbox = inbox
  }

  /**
   * Joins the game
   * @param port where the server listens
   */
  public static async join(port: number): Promise<Player> {
    const inbox = new Inbox()

    const client = await new ReliableBootstrap()
      .options({ lanes: GameHandler.lanes })
      .handler((channel: DatagramChannel): void => {
        channel.pipeline.addLast<Inbox>('inbox', inbox)
      })
      .connect({ hostname: '127.0.0.1', port })

    return new Player(client, inbox)
  }

  /**
   * Lines heard on a lane
   * @param lane lane number
   */
  public heard(lane: number): string[] {
    return this.inbox.heard.get(lane) ?? []
  }

  /**
   * Sends text on a lane
   * @param lane lane number
   * @param text what to send
   */
  public send(lane: number, text: string): void {
    this.client.peer.send(lane, text)
  }

  /**
   * Waits for a line on a lane
   * @param lane lane number
   * @param line what to wait for
   */
  public async hears(lane: number, line: string): Promise<void> {
    while (!this.heard(lane).includes(line)) await setTimeout(5)
  }

  /**
   * Leaves the game
   */
  public async leave(): Promise<void> {
    await this.client.channel.close()
  }
}

const running: GameServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    running.splice(0).map((server: GameServer): Promise<void> => server.stop()),
  )
})

test('welcomes players and relays chat and positions to the others', async (): Promise<void> => {
  const server = await GameServer.start(0)
  running.push(server)
  const ada = await Player.join(server.port)
  const bob = await Player.join(server.port)
  await ada.hears(GameHandler.chat, 'welcome #1')
  await bob.hears(GameHandler.chat, 'welcome #2')

  ada.send(GameHandler.chat, 'hello')
  ada.send(GameHandler.position, '10,20')
  await bob.hears(GameHandler.chat, '[#1] hello')
  await bob.hears(GameHandler.position, '#1 10,20')

  expect<string[]>(ada.heard(GameHandler.chat)).toEqual(['welcome #1'])
  expect<string[]>(ada.heard(GameHandler.position)).toEqual([])
  expect<number>(server.playing).toBe(2)

  await ada.leave()
  await bob.leave()
})
