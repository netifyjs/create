<img alt="Netify. Raw sockets, zero boilerplate." src="https://raw.githubusercontent.com/netifyjs/netify/main/.github/assets/banner.png" />

<p align="center">
  <a href="https://netifyjs.dev">Website</a> ·
  <a href="https://netifyjs.dev/cli/create">Docs</a> ·
  <a href="LICENSE">MIT licence</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@netifyjs/create"><img alt="npm" src="https://img.shields.io/npm/v/@netifyjs/create?color=000&labelColor=000" /></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-000?labelColor=000" /></a>
</p>

Sets up a new [Netify](https://github.com/netifyjs/netify) project.

```sh
bun create @netifyjs
npm create @netifyjs
```

Pick a server or a client, pick a starter, pick Bun or Node.js, untick any extras you don't want. You end up with a project that's installed and has its first commit.

```sh
cd netify-app
bun run dev
```

Node.js projects use `npm run dev` and need Node.js 22.18 or newer.

## Starters

| Name        | Server                      | Client                      |
| ----------- | --------------------------- | --------------------------- |
| `tcp`       | Chat room                   | Chats from the terminal     |
| `websocket` | Chat room for browsers      | Chats over WebSocket        |
| `udp`       | Echo server                 | Sends lines, prints replies |
| `reliable`  | Game server on reliable UDP | Chats and moves around      |
| `http`      | JSON API                    | Calls the API               |

A client talks to the server with the same name. Start the server in one terminal and the client in another.

## Extras

Strict TypeScript, ESLint, Prettier and tests. They're all on unless you untick them, and the `check` script runs whichever you kept.

## Flags

Flags skip the questions, which helps in CI:

```sh
bun create @netifyjs my-bot --kind client --template tcp --runtime node --no-prettier --no-git
```

npm needs `--` before them, and so do short ones like `-k` with Bun.

`bun create @netifyjs --help` lists them all.

## Licence

[MIT](LICENSE) © 2019-present Sxip
