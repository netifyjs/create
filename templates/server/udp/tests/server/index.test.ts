import { afterEach, expect, test } from 'bun:test'

import { EchoServer } from '../../src/server/index.ts'

const running: EchoServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    running.splice(0).map((server: EchoServer): Promise<void> => server.stop()),
  )
})

test('answers each datagram with the same bytes', async (): Promise<void> => {
  const server = await EchoServer.start(0)
  running.push(server)
  const heard: string[] = []
  const decoder = new TextDecoder()

  const client = await Bun.udpSocket({
    hostname: '127.0.0.1',
    socket: {
      /**
       * Keeps each reply
       * @param _ the socket
       * @param bytes what came back
       */
      data: (_: unknown, bytes: Buffer): void => {
        heard.push(decoder.decode(bytes))
      },
    },
  })

  for (const word of ['one', 'two', 'three']) {
    client.send(word, server.port, '127.0.0.1')
  }

  while (heard.length < 3) await Bun.sleep(5)
  client.close()

  expect<string[]>(heard.toSorted()).toEqual(['one', 'three', 'two'])
})
