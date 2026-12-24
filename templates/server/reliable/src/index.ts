import { GameServer } from './server/index.ts'

const server = await GameServer.start(Number(process.env['PORT'] ?? 7777))
console.log(`Game server on UDP port ${String(server.port)}`)
console.log(
  'Connect with a ReliableBootstrap client, like the one in tests/server',
)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void server.stop()
  })
}
