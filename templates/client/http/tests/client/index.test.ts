import { afterEach, expect, test } from 'bun:test'

import { ApiClient } from '../../src/client/index.ts'
import { type ApiReply } from '../../src/response/index.ts'

const servers: Bun.Server<undefined>[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: Bun.Server<undefined>): Promise<void> => server.stop(true)),
  )
})

test('gets several paths over one connection in order', async (): Promise<void> => {
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    routes: {
      '/health': Response.json({ status: 'ok' }),
    },
    /**
     * Turns down every other path
     */
    fetch(): Response {
      return new Response('Not found', { status: 404 })
    },
  })
  servers.push(server)
  const client = await ApiClient.connect('127.0.0.1', Number(server.url.port))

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
