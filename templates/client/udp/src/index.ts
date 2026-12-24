import { createInterface } from 'node:readline'

import { EchoClient } from './client/index.ts'

const hostname = process.env['HOST'] ?? '127.0.0.1'
const port = Number(process.env['PORT'] ?? 9000)
const client = await EchoClient.connect(
  hostname,
  port,
  (text: string): void => {
    console.log(text)
  },
)
console.log(`Sending to ${hostname}:${String(port)}, type a line to send it`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void client.close().then((): void => process.exit(0))
  })
}

for await (const line of createInterface({ input: process.stdin })) {
  client.send(line)
}

await client.close()
