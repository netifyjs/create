import { afterEach, expect, test } from 'bun:test'
import { createSocket, type RemoteInfo, type Socket } from 'node:dgram'
import { once } from 'node:events'
import { setTimeout } from 'node:timers/promises'

import { EchoClient } from '../../src/client/index.ts'

const servers: Socket[] = []
const clients: EchoClient[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    clients
      .splice(0)
      .map((client: EchoClient): Promise<void> => client.close()),
  )
  for (const server of servers.splice(0)) server.close()
})

test('sends datagrams and hears each one answered', async (): Promise<void> => {
  const server = createSocket('udp4')
  server.on('message', (data: Buffer, from: RemoteInfo): void => {
    server.send(data.toString().toUpperCase(), from.port, from.address)
  })
  servers.push(server)
  server.bind(0, '127.0.0.1')
  await once(server, 'listening')
  const heard: string[] = []

  const client = await EchoClient.connect(
    '127.0.0.1',
    server.address().port,
    (text: string): void => {
      heard.push(text)
    },
  )
  clients.push(client)
  client.send('ping')
  client.send('pong')
  while (heard.length < 2) await setTimeout(5)

  expect<string[]>(heard.toSorted()).toEqual(['PING', 'PONG'])
})
