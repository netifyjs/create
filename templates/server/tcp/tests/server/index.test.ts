import { afterEach, expect, test } from 'bun:test'
import { once } from 'node:events'
import { connect, type Socket } from 'node:net'
import { setTimeout } from 'node:timers/promises'

import { ChatServer } from '../../src/server/index.ts'

/**
 * A plain TCP client that keeps what it hears
 * @class
 */
class Client {
  /**
   * Text received so far
   */
  public heard: string

  /**
   * The open socket
   */
  private readonly socket: Socket

  /**
   * @param socket the open socket
   */
  private constructor(socket: Socket) {
    this.heard = ''
    this.socket = socket
    this.socket.setEncoding('utf8')
    this.socket.on('data', (text: string): void => {
      this.heard += text
    })
  }

  /**
   * Connects to the server
   * @param port where it listens
   */
  public static async connect(port: number): Promise<Client> {
    const socket = connect(port, '127.0.0.1')
    await once(socket, 'connect')

    return new Client(socket)
  }

  /**
   * Sends one line
   * @param line text without the newline
   */
  public say(line: string): void {
    this.socket.write(`${line}\n`)
  }

  /**
   * Waits to hear some text
   * @param text what to wait for
   */
  public async hears(text: string): Promise<void> {
    while (!this.heard.includes(text)) await setTimeout(5)
  }

  /**
   * Hangs up
   */
  public close(): void {
    this.socket.end()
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

test('passes a line on to everyone but the sender', async (): Promise<void> => {
  const server = await ChatServer.start(0)
  running.push(server)
  const ada = await Client.connect(server.port)
  const bob = await Client.connect(server.port)
  while (server.people < 2) await setTimeout(5)

  ada.say('hello')
  await bob.hears('hello')

  expect<string>(bob.heard).toMatch(/^\[#\d+\] hello\n$/)
  expect<string>(ada.heard).toBe('')

  ada.close()
  bob.close()
})
