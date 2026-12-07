import {
  InboundHandlerAdapter,
  PeerConnected,
  PeerDisconnected,
  ReliableMessage,
  type HandlerContext,
  type LaneOptions,
  type ReliablePeer,
} from '@netifyjs/netify'

/**
 * Welcomes players, passes chat around and relays positions
 * @class
 */
export class GameHandler extends InboundHandlerAdapter<unknown> {
  /**
   * Reliable ordered lane for chat
   */
  public static readonly chat: number = 0

  /**
   * Sequenced lane for positions
   */
  public static readonly position: number = 1

  /**
   * Lanes both ends have to agree on
   */
  public static readonly lanes: readonly LaneOptions[] = [
    { delivery: 'reliable-ordered' },
    { delivery: 'unreliable-sequenced' },
  ]

  /**
   * Everyone playing, with their player number
   */
  private readonly players: Map<ReliablePeer, number>

  /**
   * Number the next player gets
   */
  private nextNumber: number

  /**
   * @param players everyone playing
   */
  public constructor(players: Map<ReliablePeer, number>) {
    super()

    this.players = players
    this.nextNumber = 1
  }

  /**
   * Passes chat and positions on to everyone else
   * @param context where this handler sits
   * @param message whatever came in
   */
  public override channelRead(context: HandlerContext, message: unknown): void {
    if (!(message instanceof ReliableMessage)) return

    const number = this.players.get(message.peer)
    if (number === undefined) return

    const text = message.content.toString()
    const relayed =
      message.lane === GameHandler.chat
        ? `[#${String(number)}] ${text}`
        : `#${String(number)} ${text}`

    this.broadcast(message.lane, relayed, message.peer)
  }

  /**
   * Greets newcomers and forgets players who leave
   * @param context where this handler sits
   * @param event whatever was fired
   */
  public override userEventTriggered(
    context: HandlerContext,
    event: unknown,
  ): void {
    if (event instanceof PeerConnected) {
      this.join(event.peer)
      return
    }

    if (event instanceof PeerDisconnected) {
      this.players.delete(event.peer)
      return
    }

    context.fireUserEventTriggered(event)
  }

  /**
   * Gives a newcomer a number and says hello
   * @param peer who just connected
   */
  private join(peer: ReliablePeer): void {
    const number = this.nextNumber++

    this.players.set(peer, number)
    peer.send(GameHandler.chat, `welcome #${String(number)}`)
  }

  /**
   * Sends text to every player but one
   * @param lane lane to send on
   * @param text what to send
   * @param sender who to skip
   */
  private broadcast(lane: number, text: string, sender: ReliablePeer): void {
    const bytes = new TextEncoder().encode(text)

    for (const peer of this.players.keys()) {
      if (peer !== sender) peer.send(lane, bytes)
    }
  }
}
