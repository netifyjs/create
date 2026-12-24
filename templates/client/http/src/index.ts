import { ApiClient } from './client/index.ts'

const hostname = process.env['HOST'] ?? '127.0.0.1'
const port = Number(process.env['PORT'] ?? 8080)
const client = await ApiClient.connect(hostname, port)

for (const path of ['/', '/health']) {
  const reply = await client.get(path)
  console.log(`GET ${path} ${String(reply.status)} ${reply.body.trim()}`)
}

await client.close()
