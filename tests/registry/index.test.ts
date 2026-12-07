import { afterEach, expect, test } from 'bun:test'

import { Registry } from '../../src/registry/index.ts'
import { caught } from '../fixtures/rejection/index.ts'

const servers: Bun.Server<undefined>[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    servers
      .splice(0)
      .map((server: Bun.Server<undefined>): Promise<void> => server.stop()),
  )
})

/**
 * A registry that knows one package
 */
const fakeRegistry = (): string => {
  const server = Bun.serve({
    port: 0,
    /**
     * Answers for @netifyjs/netify and nothing else
     * @param request what was asked
     */
    fetch: (request: Request): Response =>
      new URL(request.url).pathname === '/@netifyjs/netify/latest'
        ? Response.json({ version: '1.2.3' })
        : new Response('Not found', { status: 404 }),
  })
  servers.push(server)

  return `http://127.0.0.1:${String(server.port)}`
}

test('looks up the latest version of each package', async (): Promise<void> => {
  const registry = new Registry(fakeRegistry())

  expect<Map<string, string>>(
    await registry.latest(['@netifyjs/netify']),
  ).toEqual(new Map<string, string>([['@netifyjs/netify', '1.2.3']]))
  expect<string>(
    (await caught(registry.latest(['@netifyjs/missing']))).message,
  ).toBe('Version lookup failed for @netifyjs/missing')
  expect<string>(
    (await caught(new Registry('http://127.0.0.1:9').latest(['x']))).message,
  ).toBe('npm registry is unreachable')
})
