import { EchoServer } from './server/index.ts'

const server = await EchoServer.start(Number(process.env['PORT'] ?? 9000))
console.log(`UDP echo on port ${String(server.port)}`)
console.log(`Try it with nc -u 127.0.0.1 ${String(server.port)}`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void server.stop()
  })
}
