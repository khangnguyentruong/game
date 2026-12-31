import Peer, { DataConnection } from 'peerjs';

export interface NetMsg {
  f?: string;
  t: string;
  [k: string]: any;
}

const PREFIX = 'volt-duel-room-';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeRoomCode(): string {
  let s = '';
  for (let i = 0; i < 5; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)];
  return s;
}

/**
 * Peer-to-peer room. The host relays every message to the other peers (star topology),
 * so clients only need a single connection to the host.
 */
export class MultiplayerSession {
  public peer: Peer | null = null;
  public conns: DataConnection[] = [];
  public myId = '';
  public name: string;
  public isHost: boolean;
  public roomCode: string;
  public onMessage: (m: NetMsg) => void = () => {};
  public onPeers: (count: number) => void = () => {};
  public onError: (msg: string) => void = () => {};

  constructor(opts: { name: string; isHost: boolean; roomCode: string }) {
    this.name = opts.name;
    this.isHost = opts.isHost;
    this.roomCode = opts.roomCode;
  }

  public open(): Promise<string> {
    return new Promise((resolve, reject) => {
      const peer = this.isHost ? new Peer(PREFIX + this.roomCode) : new Peer();
      this.peer = peer;
      peer.on('open', (id: string) => {
        this.myId = id;
        resolve(id);
      });
      peer.on('connection', (conn: DataConnection) => this.attach(conn));
      peer.on('error', (err: unknown) => {
        this.onError(String((err as { type?: string })?.type ?? err));
        reject(err);
      });
    });
  }

  public join(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.peer) return reject(new Error('no peer'));
      const conn = this.peer.connect(PREFIX + this.roomCode, { reliable: true });
      const timer = setTimeout(() => reject(new Error('timeout')), 10000);
      conn.on('open', () => {
        clearTimeout(timer);
        this.attach(conn);
        resolve();
      });
      conn.on('error', (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  private attach(conn: DataConnection) {
    if (this.conns.some((c) => c.peer === conn.peer)) return;
    this.conns.push(conn);
    this.onPeers(this.conns.length + 1);

    conn.on('data', (raw: unknown) => {
      const m = raw as NetMsg;
      if (this.isHost) {
        for (const c of this.conns) {
          if (c !== conn && c.open) c.send(m);
        }
      }
      this.onMessage(m);
    });

    conn.on('close', () => {
      this.conns = this.conns.filter((c) => c !== conn);
      this.onPeers(this.conns.length + 1);
      const bye: NetMsg = { t: 'bye', f: conn.peer };
      if (this.isHost) {
        for (const c of this.conns) if (c.open) c.send(bye);
      }
      this.onMessage(bye);
    });
  }

  public send(partial: Record<string, any>) {
    const m: NetMsg = { ...partial, f: this.myId } as NetMsg;
    for (const c of this.conns) {
      if (c.open) c.send(m);
    }
  }

  public close() {
    for (const c of this.conns) {
      try {
        c.close();
      } catch {
        // ignore
      }
    }
    this.conns = [];
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
  }
}
