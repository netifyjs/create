import { createInterface } from 'node:readline'

import { ChatClient } from './client/index.ts'

const hostname = process.env['HOST'] ?? '127.0.0.1'
const port = Number(process.env['PORT'] ?? 9000)
const client = await ChatClient.connect(
  hostname,
  port,
  (line: string): void => {
    console.log(line)
  },
)
console.log(`Connected to ${hostname}:${String(port)}, type a line to send it`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void client.close()
  })
}

void client.closed.then((): void => {
  console.log('Disconnected')
  process.exit(0)
})

for await (const line of createInterface({ input: process.stdin })) {
  client.say(line)
}

await client.close()
