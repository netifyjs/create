import { afterEach, expect, test } from 'bun:test'
import { createSocket } from 'node:dgram'
import { setTimeout } from 'node:timers/promises'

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

  const client = createSocket('udp4')
  client.on('message', (bytes: Buffer): void => {
    heard.push(bytes.toString())
  })

  for (const word of ['one', 'two', 'three']) {
    client.send(word, server.port, '127.0.0.1')
  }

  while (heard.length < 3) await setTimeout(5)
  client.close()

  expect<string[]>(heard.toSorted()).toEqual(['one', 'three', 'two'])
})
