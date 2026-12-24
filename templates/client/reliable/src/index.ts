import { createInterface } from 'node:readline'

import { GameClient } from './client/index.ts'

const hostname = process.env['HOST'] ?? '127.0.0.1'
const port = Number(process.env['PORT'] ?? 7777)
const client = await GameClient.connect(
  hostname,
  port,
  (text: string): void => {
    console.log(text)
  },
)
console.log(`Connected to ${hostname}:${String(port)}, type a line to chat`)

let x = 0
let y = 0
const walking = setInterval((): void => {
  x += Math.round(Math.random() * 2 - 1)
  y += Math.round(Math.random() * 2 - 1)
  client.move(x, y)
}, 1000)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, (): void => {
    void client.close()
  })
}

void client.closed.then((): void => {
  clearInterval(walking)
  console.log('Disconnected')
  process.exit(0)
})

for await (const line of createInterface({ input: process.stdin })) {
  client.say(line)
}

await client.close()
