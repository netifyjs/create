import { afterEach, expect, test } from 'bun:test'
import { setTimeout } from 'node:timers/promises'

import { ChatServer } from '../../src/server/index.ts'

/**
 * A browser style client that keeps what it hears
 * @class
 */
class Client {
  /**
   * Text messages received so far
   */
  public readonly heard: string[]

  /**
   * The open socket
   */
  private readonly socket: WebSocket

  /**
   * @param socket the open socket
   */
  private constructor(socket: WebSocket) {
    this.socket = socket
    this.heard = []
    this.socket.addEventListener('message', (event: MessageEvent): void => {
      this.heard.push(String(event.data))
    })
  }

  /**
   * Connects and waits for the socket to open
   * @param url where to connect
   */
  public static async connect(url: string): Promise<Client> {
    const socket = new WebSocket(url)
    const opened = Promise.withResolvers<undefined>()
    socket.addEventListener('open', (): void => {
      opened.resolve(undefined)
    })
    socket.addEventListener('error', (): void => {
      opened.reject(new Error('Socket did not open'))
    })

    await opened.promise
    return new Client(socket)
  }

  /**
   * Sends a text message
   * @param text what to say
   */
  public say(text: string): void {
    this.socket.send(text)
  }

  /**
   * Waits for a message to arrive
   * @param count how many messages to wait for
   */
  public async hears(count: number): Promise<void> {
    while (this.heard.length < count) await setTimeout(5)
  }

  /**
   * Hangs up
   */
  public close(): void {
    this.socket.close()
  }
}

const running: ChatServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    running
      .splice(0)
      .map((server: ChatServer): Promise<void> => server.drain()),
  )
})

test('passes a message on to everyone but the sender', async (): Promise<void> => {
  const server = await ChatServer.start(0)
  running.push(server)
  const ada = await Client.connect(server.url)
  const bob = await Client.connect(server.url)
  while (server.people < 2) await setTimeout(5)

  ada.say('hello')
  await bob.hears(1)

  expect<string[]>(bob.heard).toHaveLength(1)
  expect<string | undefined>(bob.heard[0]).toMatch(/^\[#\d+\] hello$/)
  expect<string[]>(ada.heard).toEqual([])

  ada.close()
  bob.close()
})
