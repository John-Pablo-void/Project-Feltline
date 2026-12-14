import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createConnection } from 'node:net';
import { createInterface } from 'node:readline/promises';
import { Room } from '../src/room/room';
import { parseCode, type Transport } from '../src/room/protocol';
import { type Snapshot } from '../src/room/host';
import { sidesOf } from '../src/engine/model';
import { handTotal } from '../src/engine/pots';
import { stageName, schedule, clockText } from '../src/engine/schedule';
import { status } from '../src/engine/game';

export function desktopTransport(): Transport {
  let socket: ReturnType<typeof createConnection>;
  return {
    random: () => randomBytes(24),
    async start(target, receive) {
      const peer = 'host-socket';
      if (!target) throw Error('Use a display invite.');
      socket = createConnection({ host: target, port: 42839 });
      socket.setNoDelay();
      socket.setTimeout(24000, () => socket.destroy());
      let buffer = '';
      socket.on('connect', () => receive({ peer, kind: 'open', data: '' }));
      socket.on('data', (bytes) => {
        buffer += bytes.toString('ascii');
        for (let i = buffer.indexOf('\n'); i >= 0; i = buffer.indexOf('\n')) {
          if (i > 65536) return socket.destroy();
          receive({ peer, kind: 'message', data: buffer.slice(0, i) });
          buffer = buffer.slice(i + 1);
        }
        if (buffer.length > 65536) socket.destroy();
      });
      socket.on('error', () => socket.destroy());
      socket.on('close', () => receive({ peer, kind: 'close', data: '' }));
      return target;
    },
    send(_, data) {
      socket.write(data + '\n');
    },
    drop() {
      socket?.destroy();
    },
    stop() {
      socket?.destroy();
    },
  };
}
function escape(text: string) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
export function screen(s?: Snapshot) {
  if (!s?.spectator) return '<h1>Waiting for the display invite…</h1>';
  const b = s.board,
    state = b?.state;
  if (!state)
    return '<h1>' + escape(s.name) + '</h1><p>Lobby · ' + s.players.length + ' seated</p>';
  const c =
    state.rules.tournament && b?.clock
      ? schedule(
          state.rules.tournament.levels,
          b.clock.ms + Math.max(0, Date.now() - (b.since ?? Date.now())),
        )
      : undefined;
  const positions = sidesOf(state.players.length, state.sides);
  const seats = state.seats.map((id, i) => {
    const p = state.players[id],
      angle = positions ? (Math.PI * positions[i]) / 2 : (2 * Math.PI * i) / state.players.length;
    const delta = state.result?.delta[id];
    const role = [
      id === state.dealer ? 'D' : '',
      id === state.sb ? 'SB' : '',
      id === state.bb ? 'BB' : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const line =
      delta === undefined
        ? status(state, id) + (p.total ? ' · ' + p.total + ' in' : '')
        : (delta > 0 ? '+' : '') + delta + ' net';
    return (
      '<article class="' +
      (id === state.actor || state.result?.won[id] ? 'live' : p.fold || p.out ? 'fold' : '') +
      '" style="left:' +
      (50 + 40 * Math.sin(angle)) +
      '%;top:' +
      (50 - 39 * Math.cos(angle)) +
      '%"><strong>' +
      escape(p.name) +
      '</strong><b>' +
      p.stack +
      '</b><small>' +
      role +
      ' ' +
      line +
      '</small></article>'
    );
  });
  const headline = state.result
    ? state.players
        .flatMap((p, i) =>
          state.result!.won[i] ? [escape(p.name) + ' +' + state.result!.won[i]] : [],
        )
        .join(' · ')
    : 'Pot ' + handTotal(state);
  const action = state.players[state.actor];
  return (
    '<header><b>♠ FELTLINE</b>　' +
    escape(s.name) +
    '<span>Hand ' +
    state.hand +
    '　 SB ' +
    state.small +
    '　 BB ' +
    state.big +
    '</span></header><main><section><small>' +
    escape(state.rules.variant ?? 'Hold’em') +
    '　·　' +
    (state.result ? 'Hand complete' : stageName(state)) +
    '</small><h1>' +
    headline +
    '</h1>' +
    (action ? escape(action.name) + ' to act' : '') +
    '</section>' +
    seats.join('') +
    '</main><footer>LIVE DISPLAY　·　Level ' +
    state.level +
    (c
      ? '　' +
        (c.break ? 'BREAK ' : '') +
        clockText(c.left) +
        (c.next ? '　Next ' + c.next.small + ' / ' + c.next.big : '')
      : '') +
    '</footer>'
  );
}
const shell = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="2"><title>FELTLINE · Table display</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:3vh 3vw;background:#04201c;color:#fff4de;font:600 clamp(14px,1.55vw,48px) system-ui;text-align:center}header{text-align:left;height:9vh}span{float:right}b,small,h1,footer{color:#ffda8b}h1{font:700 3.4vw Georgia,serif;margin:1vh 0}main{height:76vh;position:relative;background:radial-gradient(ellipse,#15614b,#053d32);border-radius:42vh;border:0.6vw double #c29448;box-shadow:inset 0 0 10vw #031f1a}section,article{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);overflow-wrap:anywhere}section{width:43%;max-height:34vh;overflow:auto}article{width:17%;font-size:min(1.46vw,3vh);background:#092d27;box-shadow:0 6px 16px #001c1680;padding:1vh;border:1px solid #827457;border-radius:1vw}strong,small,b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}b{font-size:1.26em}header b{display:inline;font-family:Georgia,serif}.live{border:3px solid #ffdc8c;box-shadow:0 0 22px #ffc95666}.fold{opacity:.64}footer{margin-top:3vh;font-size:0.85em;letter-spacing:0.1em}
</style><body>`;
export function viewer(room: Room) {
  const path = '/' + randomBytes(16).toString('hex');
  const server = createServer((req, res) => {
    if (
      req.headers.host !== '127.0.0.1:' + req.socket.localPort ||
      req.method !== 'GET' ||
      req.url !== path
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    });
    const state = room.view();
    res.end(
      shell +
        (state.closed ? '<h1>Display disconnected</h1>' : screen(state.snapshot)) +
        '</body></html>',
    );
  });
  server.listen(0, '127.0.0.1');
  return { server, path };
}
async function main() {
  const input = createInterface({ input: process.stdin, output: process.stdout });
  const value = await input.question(
    'FELTLINE · Enter the display code from Invite → Display code\n> ',
  );
  input.close();
  const { code } = parseCode(value);
  const denied = (): never => {
    throw Error('Read-only');
  };
  const room = new Room(desktopTransport(), { load: denied, save: denied });
  await room.start({ join: code, player: { name: 'Display', color: '#ffffff' }, watch: true });
  const { server, path } = viewer(room);
  server.on('listening', () => {
    const addr = server.address();
    if (addr && typeof addr !== 'string')
      console.log(
        'Open on this computer\nhttp://127.0.0.1:' + addr.port + path + '\nUse Ctrl+C to stop.',
      );
  });
  room.subscribe(() => {
    if (room.view().closed) {
      console.log(room.view().status);
      setTimeout(() => server.close(), 3000);
    }
  });
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
