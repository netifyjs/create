import { createInterface } from 'node:readline'

import { ChatClient } from './client/index.ts'

const url = process.env['URL'] ?? 'ws://127.0.0.1:8080/chat'
const client = await ChatClient.connect(url, (text: string): void => {
  console.log(text)
})
console.log(`Connected to ${url}, type a line to send it`)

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
