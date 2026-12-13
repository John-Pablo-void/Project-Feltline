import { requireOptionalNativeModule } from 'expo';
import { bytesToHex } from '@noble/ciphers/utils';
import type { Packet, Transport } from './protocol';

type Lan = {
  addListener(
    event: 'packet',
    listener: (event: Packet & { session: string }) => void,
  ): { remove(): void };
  entropy(): number[];
  start(target: string, session: string): Promise<string>;
  send(peer: string, data: string): Promise<void>;
  drop(peer: string): Promise<void>;
  stop(): Promise<void>;
};
export function network(): Transport {
  const module = requireOptionalNativeModule<Lan>('FeltlineLan');
  if (!module) throw new Error('Install the FELTLINE app build to use Wi-Fi rooms.');
  const random = () => Uint8Array.from(module.entropy());
  const session = bytesToHex(random());
  let subscription: { remove(): void } | undefined;
  return {
    random,
    start(target, receive) {
      subscription = module.addListener('packet', (e) => {
        if (e.session === session) receive(e);
      });
      return module.start(target, session);
    },
    send(peer, data) {
      module.send(peer, data).catch(() => module.drop(peer));
    },
    drop(peer) {
      module.drop(peer).catch(() => {});
    },
    stop() {
      subscription?.remove();
      module.stop().catch(() => {});
    },
  };
}
