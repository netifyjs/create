/**
 * Which side of the connection a starter is
 */
export type Kind = 'server' | 'client'

/**
 * A starter project the CLI can write out
 * @class
 */
export class Template {
  /**
   * Both sides, in the order the picker shows them
   */
  public static readonly kinds: readonly Kind[] = ['server', 'client']

  /**
   * Every starter, in the order the picker shows them
   */
  public static readonly all: readonly Template[] = [
    Template.of('server', 'tcp', 'TCP chat', 'line based chat room', [
      'netify',
    ]),
    Template.of('server', 'websocket', 'WebSocket chat', 'chat for browsers', [
      'netify',
    ]),
    Template.of('server', 'udp', 'UDP echo', 'answers each datagram', [
      'netify',
    ]),
    Template.of('server', 'reliable', 'Reliable UDP game', 'lanes and acks', [
      'netify',
    ]),
    Template.of('server', 'http', 'HTTP server', 'JSON API with routes', [
      'netify',
    ]),
    Template.of('server', 'smartfox', 'SmartFoxServer 2X', 'zones and rooms', [
      'netify',
      'protocol',
    ]),
    Template.of(
      'server',
      'smartfox-pro',
      'SmartFoxServer Pro',
      'zones, rooms and extensions',
      ['netify', 'protocol'],
    ),
    Template.of('server', 'photon', 'Photon server', 'name, master and game', [
      'netify',
      'protocol',
    ]),
    Template.of('server', 'sharded', 'Sharded SmartFox', 'zones over cores', [
      'netify',
      'protocol',
    ]),
    Template.of('client', 'tcp', 'TCP chat client', 'types lines to the room', [
      'netify',
    ]),
    Template.of(
      'client',
      'websocket',
      'WebSocket chat client',
      'joins the chat over WebSocket',
      ['netify'],
    ),
    Template.of(
      'client',
      'udp',
      'UDP client',
      'sends datagrams, prints replies',
      ['netify'],
    ),
    Template.of(
      'client',
      'reliable',
      'Reliable UDP client',
      'chats and sends positions',
      ['netify'],
    ),
    Template.of('client', 'http', 'HTTP client', 'calls an API', ['netify']),
    Template.of(
      'client',
      'smartfox',
      'SmartFoxServer 2X bot',
      'logs in and scores',
      ['netify', 'protocol'],
    ),
    Template.of(
      'client',
      'smartfox-pro',
      'SmartFoxServer Pro bot',
      'logs in and scores',
      ['netify', 'protocol'],
    ),
    Template.of('client', 'photon', 'Photon bot', 'joins a room and chats', [
      'netify',
      'protocol',
    ]),
  ]

  /**
   * Server or client
   */
  public readonly kind: Kind

  /**
   * Folder name under its kind, and what --template takes
   */
  public readonly name: string

  /**
   * Shown in the picker
   */
  public readonly title: string

  /**
   * One line under the title
   */
  public readonly hint: string

  /**
   * Netify packages it runs on, without the scope
   */
  public readonly packages: readonly string[]

  /**
   * @param kind server or client
   * @param name folder and flag value
   * @param title picker label
   * @param hint picker detail
   * @param packages Netify packages it needs
   */
  private constructor(
    kind: Kind,
    name: string,
    title: string,
    hint: string,
    packages: readonly string[],
  ) {
    this.kind = kind
    this.name = name
    this.title = title
    this.hint = hint
    this.packages = packages
  }

  /**
   * Builds one entry of the list
   * @param kind server or client
   * @param name folder and flag value
   * @param title picker label
   * @param hint picker detail
   * @param packages Netify packages it needs
   */
  private static of(
    kind: Kind,
    name: string,
    title: string,
    hint: string,
    packages: readonly string[],
  ): Template {
    return new Template(kind, name, title, hint, packages)
  }

  /**
   * The kind a word names, or null
   * @param name what was typed
   */
  public static kind(name: string): Kind | null {
    return Template.kinds.find((kind: Kind): boolean => kind === name) ?? null
  }

  /**
   * Every starter of one kind
   * @param kind server or client
   */
  public static list(kind: Kind): Template[] {
    return Template.all.filter(
      (template: Template): boolean => template.kind === kind,
    )
  }

  /**
   * Finds a starter by kind and name, or null
   * @param kind server or client
   * @param name what was asked for
   */
  public static named(kind: Kind, name: string): Template | null {
    return (
      Template.all.find(
        (template: Template): boolean =>
          template.kind === kind && template.name === name,
      ) ?? null
    )
  }

  /**
   * Where its files sit under the templates folder
   */
  public get path(): string {
    return `${this.kind}/${this.name}`
  }

  /**
   * Full npm names of the packages it needs
   */
  public get dependencies(): string[] {
    return this.packages.map((name: string): string => `@netifyjs/${name}`)
  }
}
