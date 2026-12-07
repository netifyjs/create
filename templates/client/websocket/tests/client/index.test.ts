import { afterEach, expect, test } from 'bun:test'

import { ChatClient } from '../../src/client/index.ts'

const servers: Bun.Server<undefined>[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: Bun.Server<undefined>): Promise<void> => server.stop(true)),
  )
})

test('upgrades, sends messages, hears the answers and notices the close', async (): Promise<void> => {
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    /**
     * Upgrades every request
     * @param request the upgrade
     * @param bun the server
     */
    fetch(request: Request, bun: Bun.Server<undefined>): Response | undefined {
      return bun.upgrade(request)
        ? undefined
        : new Response(null, { status: 400 })
    },
    websocket: {
      /**
       * Echoes a message, and hangs up on bye
       * @param socket the client
       * @param message what it sent
       */
      message(
        socket: Bun.ServerWebSocket<undefined>,
        message: string | Buffer,
      ): void {
        socket.send(`you said ${message.toString()}`)
        if (message.toString() === 'bye') socket.close()
      },
    },
  })
  servers.push(server)
  const heard: string[] = []

  const client = await ChatClient.connect(
    `ws://${server.url.host}/chat`,
    (text: string): void => {
      heard.push(text)
    },
  )
  client.say('hello')
  client.say('bye')
  await client.closed

  expect<string[]>(heard).toEqual(['you said hello', 'you said bye'])
})
