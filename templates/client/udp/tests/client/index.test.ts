import { afterEach, expect, test } from 'bun:test'

import { EchoClient } from '../../src/client/index.ts'

const servers: Bun.udp.Socket<'buffer'>[] = []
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
  const server = await Bun.udpSocket({
    hostname: '127.0.0.1',
    socket: {
      /**
       * Sends each datagram back in capitals
       * @param socket the server
       * @param data what arrived
       * @param port where it came from
       * @param address its host
       */
      data(socket, data: Buffer, port: number, address: string): void {
        socket.send(data.toString().toUpperCase(), port, address)
      },
    },
  })
  servers.push(server)
  const heard: string[] = []

  const client = await EchoClient.connect(
    '127.0.0.1',
    server.port,
    (text: string): void => {
      heard.push(text)
    },
  )
  clients.push(client)
  client.send('ping')
  client.send('pong')
  while (heard.length < 2) await Bun.sleep(5)

  expect<string[]>(heard.toSorted()).toEqual(['PING', 'PONG'])
})
