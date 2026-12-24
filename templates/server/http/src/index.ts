import { ApiServer } from './server/index.ts'

const server = await ApiServer.start(Number(process.env['PORT'] ?? 8080))
console.log(`API on http://localhost:${String(server.port)}`)
console.log(`Try curl localhost:${String(server.port)}/health`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void server.drain()
  })
}
