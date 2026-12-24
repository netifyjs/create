import { afterEach, expect, test } from 'bun:test'
import { once } from 'node:events'
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http'
import { type AddressInfo } from 'node:net'

import { ApiClient } from '../../src/client/index.ts'
import { type ApiReply } from '../../src/response/index.ts'

const servers: Server[] = []

afterEach((): void => {
  for (const server of servers.splice(0)) server.close()
})

test('gets several paths over one connection in order', async (): Promise<void> => {
  const server = createServer(
    (request: IncomingMessage, response: ServerResponse): void => {
      if (request.url === '/health') {
        response.end('{"status":"ok"}')
        return
      }

      response.statusCode = 404
      response.end('Not found')
    },
  )
  servers.push(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  const { port } = server.address() as AddressInfo
  const client = await ApiClient.connect('127.0.0.1', port)

  const replies = await Promise.all([
    client.get('/health'),
    client.get('/nowhere'),
  ])
  await client.close()

  expect<ApiReply[]>(replies).toEqual([
    { status: 200, body: '{"status":"ok"}' },
    { status: 404, body: 'Not found' },
  ])
})
