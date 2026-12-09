import { afterEach, expect, test } from 'bun:test'

import { ChatServer } from '../../src/server/index.ts'

/**
 * Text a client has received
 */
type Heard = {
  /**
   * Everything so far
   */
  text: string
}

/**
 * A plain TCP client that keeps what it hears
 * @class
 */
class Client {
  /**
   * The open socket
   */
  private readonly socket: Bun.Socket<Heard>

  /**
   * @param socket the open socket
   */
  private constructor(socket: Bun.Socket<Heard>) {
    this.socket = socket
  }

  /**
   * Connects to the server
   * @param port where it listens
   */
  public static async connect(port: number): Promise<Client> {
    const decoder = new TextDecoder()

    const socket = await Bun.connect<Heard>({
      hostname: '127.0.0.1',
      port,
      data: { text: '' },
      socket: {
        /**
         * Keeps what arrives
         * @param socket where it came in
         * @param bytes what came in
         */
        data: (socket: Bun.Socket<Heard>, bytes: Uint8Array): void => {
          socket.data.text += decoder.decode(bytes)
        },
      },
    })

    return new Client(socket)
  }

  /**
   * Everything heard so far
   */
  public get heard(): string {
    return this.socket.data.text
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
    while (!this.heard.includes(text)) await Bun.sleep(5)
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
  while (server.people < 2) await Bun.sleep(5)

  ada.say('hello')
  await bob.hears('hello')

  expect<string>(bob.heard).toMatch(/^\[#\d+\] hello\n$/)
  expect<string>(ada.heard).toBe('')

  ada.close()
  bob.close()
})
