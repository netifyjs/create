import { ChatServer } from './server/index.ts'

const server = await ChatServer.start(Number(process.env['PORT'] ?? 9000))
console.log(`Chat room on port ${String(server.port)}`)
console.log(`Try it in two terminals with nc localhost ${String(server.port)}`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void server.drain()
  })
}
