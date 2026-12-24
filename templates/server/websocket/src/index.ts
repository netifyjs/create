import { ChatServer } from './server/index.ts'

const server = await ChatServer.start(Number(process.env['PORT'] ?? 8080))
console.log(`Chat room on ${server.url}`)
console.log('Connect two browser tabs with new WebSocket(url) and send text')

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void server.drain()
  })
}
