import { xchacha20poly1305 } from '@noble/ciphers/chacha';
import { bytesToHex, hexToBytes, utf8ToBytes, bytesToUtf8 } from '@noble/ciphers/utils';
import { x25519 } from '@noble/curves/ed25519';
import { hkdf } from '@noble/hashes/hkdf';
import { sha256 } from '@noble/hashes/sha256';
import { assert } from '../engine/model';

export type Packet = { peer: string; kind: 'open' | 'message' | 'close' | 'failed'; data: string };
export interface Transport {
  start(target: string, receive: (event: Packet) => void): Promise<string>;
  send(peer: string, data: string): void;
  drop(peer: string): void;
  stop(): void;
  random(): Uint8Array;
}

// Five base32 characters address only RFC 1918 hosts. Seven more are a fresh room secret.
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const invalid = 'Check the 12 characters in the room code.';
export function createCode(ip: string, random: Uint8Array) {
  const [a, b, c, d] = ip.split('.').map(Number);
  const net =
    a === 10
      ? b
      : a === 172 && b >= 16 && b < 32
        ? 256 + b - 16
        : a === 192 && b === 168
          ? 272
          : -1;
  assert(net >= 0, 'Connect to a private Wi-Fi network or hotspot.');
  let n = (net * 256 + c) * 256 + d;
  let prefix = '';
  for (let i = 0; i < 5; i++) {
    prefix = alphabet[n % 32] + prefix;
    n = Math.floor(n / 32);
  }
  return prefix + Array.from(random.slice(0, 7), (v) => alphabet[v % 32]).join('');
}
export function displayCode(code: string) {
  return code.match(/.{1,4}/g)?.join(' ') ?? '';
}
export function parseCode(text: string) {
  const code = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[LI]/g, '1');
  assert(code.length === 12 && [...code].every((c) => alphabet.includes(c)), invalid);
  const num = [...code.slice(0, 5)].reduce((n, c) => n * 32 + alphabet.indexOf(c), 0);
  const net = num >>> 16;
  assert(net <= 272, invalid);
  const prefix = net === 272 ? '192.168' : net >= 256 ? '172.' + (net - 240) : '10.' + net;
  return { code, address: prefix + '.' + ((num >>> 8) & 255) + '.' + (num & 255) };
}

// Each TCP connection starts with a new random challenge. Ordered delivery permits
// implied nonces, disjoint in each direction. Replayed frames fail authentication.
export function hello(entropy: Uint8Array) {
  const secret = sha256(entropy);
  const publicKey = 'FL2' + bytesToHex(x25519.getPublicKey(secret));
  return {
    publicKey,
    connect(peer: string, code: string, host: boolean) {
      assert(
        /^FL2[0-9a-f]{64}$/.test(peer) && peer !== publicKey,
        'Use FELTLINE 1.5 on every device.',
      );
      const shared = x25519.getSharedSecret(secret, hexToBytes(peer.slice(3)));
      const transcript = host ? publicKey + peer : peer + publicKey;
      const key = hkdf(sha256, shared, utf8ToBytes(code), utf8ToBytes(transcript), 32);
      return channel(key, host);
    },
  };
}
function channel(key: Uint8Array, host: boolean) {
  let sent = 0,
    received = 0;
  function cipher(server: boolean, index: number) {
    const nonce = new Uint8Array(24);
    nonce[0] = Number(server);
    new DataView(nonce.buffer).setFloat64(8, index);
    return xchacha20poly1305(key, nonce);
  }
  return {
    check: bytesToHex(sha256(key)).slice(0, 8).toUpperCase(),
    seal(message: unknown) {
      return bytesToHex(cipher(host, sent++).encrypt(utf8ToBytes(JSON.stringify(message))));
    },
    read(line: string) {
      assert(line.length <= 65536, 'Frame too long.');
      const text = bytesToUtf8(cipher(!host, received++).decrypt(hexToBytes(line)));
      return JSON.parse(text);
    },
  };
}
export type Wire = ReturnType<typeof channel>;
