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

test('rejects invalid urls, names, manifests and versions', async (): Promise<void> => {
  const server = Bun.serve({
    /**
     * Any free local port
     */
    port: 0,
    /**
     * Returns broken payloads per package name
     * @param request what was asked
     */
    fetch: (request: Request): Response => {
      const { pathname } = new URL(request.url)
      if (pathname === '/bad-json/latest') return new Response('not json')
      if (pathname === '/null-body/latest') return Response.json(null)
      if (pathname === '/array-body/latest') return Response.json([])
      if (pathname === '/bad-semver/latest') {
        return Response.json({ version: '1.2.3 && evil' })
      }

      if (pathname === '/missing-version/latest') return Response.json({})
      if (pathname === '/pre-release/latest') {
        return Response.json({ version: '1.2.3-beta.1+build.4' })
      }

      return new Response('Not found', { status: 404 })
    },
  })
  servers.push(server)

  const registry = new Registry(`http://127.0.0.1:${String(server.port)}///`)

  expect<() => Registry>(
    (): Registry => new Registry('ftp://example.com'),
  ).toThrow('Registry URL must use http or https')
  expect<() => Registry>((): Registry => new Registry('not a url')).toThrow(
    'Registry URL is invalid',
  )
  expect<string>((await caught(registry.latest(['../escape']))).message).toBe(
    'Package name is invalid',
  )
  expect<string>(
    (await caught(registry.latest(['@netifyjs/netify?x=1']))).message,
  ).toBe('Package name is invalid')
  expect<string>(
    (await caught(registry.latest(['@netifyjs/netify#tag']))).message,
  ).toBe('Package name is invalid')
  expect<string>((await caught(registry.latest(['bad-json']))).message).toBe(
    'Invalid manifest for bad-json',
  )
  expect<string>((await caught(registry.latest(['null-body']))).message).toBe(
    'Invalid manifest for null-body',
  )
  expect<string>((await caught(registry.latest(['array-body']))).message).toBe(
    'Invalid manifest for array-body',
  )
  expect<string>(
    (await caught(registry.latest(['missing-version']))).message,
  ).toBe('Version is missing for missing-version')
  expect<string>((await caught(registry.latest(['bad-semver']))).message).toBe(
    'Version is invalid for bad-semver',
  )
  expect<Map<string, string>>(await registry.latest(['pre-release'])).toEqual(
    new Map<string, string>([['pre-release', '1.2.3-beta.1+build.4']]),
  )
})
