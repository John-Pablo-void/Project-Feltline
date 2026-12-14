// Browser QA uses the same protocol between tabs. Installed apps use native TCP.
import type { Packet, Transport } from './protocol';
export function network(): Transport {
  const random = () => crypto.getRandomValues(new Uint8Array(24));
  const id = Array.from(random()).join('-');
  let bus: BroadcastChannel | undefined;
  let host = false;
  const peers = new Set<string>();
  function send(peer: string, kind: Packet['kind'], data = '') {
    // A final heartbeat can run between pagehide and the tab being destroyed.
    bus?.postMessage({ to: host ? 'guest' : 'host', peer, kind, data });
  }
  function stop() {
    if (!bus) return;
    for (const peer of peers) send(peer, 'close');
    bus.close();
    bus = undefined;
    window.removeEventListener('pagehide', stop);
    peers.clear();
  }
  return {
    random,
    stop,
    async start(target, receive) {
      host = !target;
      const addr = target || '10.' + random().slice(0, 3).join('.');
      bus = new BroadcastChannel('feltline-' + addr);
      bus.onmessage = ({ data: e }) => {
        if (e.to !== (host ? 'host' : 'guest') || (!host && e.peer !== id)) return;
        if (e.kind === 'open') peers.add(e.peer);
        if (e.kind === 'close') peers.delete(e.peer);
        receive(e);
      };
      window.addEventListener('pagehide', stop);
      if (!host) {
        peers.add(id);
        receive({ kind: 'open', peer: id, data: '' });
        send(id, 'open');
      }
      return addr;
    },
    send(peer, data) {
      send(peer, 'message', data);
    },
    drop(peer) {
      send(peer, 'close');
      peers.delete(peer);
    },
  };
}
