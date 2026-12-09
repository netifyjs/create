import { afterEach, expect, test } from 'bun:test'

import { ApiServer } from '../../src/server/index.ts'

const running: ApiServer[] = []

afterEach(async (): Promise<void> => {
  await Promise.all(
    running.splice(0).map((server: ApiServer): Promise<void> => server.drain()),
  )
})

test('answers its routes with JSON and anything else with a 404', async (): Promise<void> => {
  const server = await ApiServer.start(0)
  running.push(server)
  const base = `http://127.0.0.1:${String(server.port)}`

  const root = await fetch(`${base}/`)
  const health = await fetch(`${base}/health?verbose=1`)
  const missing = await fetch(`${base}/nowhere`)

  expect<number>(root.status).toBe(200)
  expect<string | null>(root.headers.get('content-type')).toStartWith(
    'application/json',
  )
  expect<unknown>(await root.json()).toEqual({ hello: 'netify' })
  expect<unknown>(await health.json()).toMatchObject({ status: 'ok' })
  expect<number>(missing.status).toBe(404)
  expect<unknown>(await missing.json()).toEqual({ error: 'Not found' })
})
