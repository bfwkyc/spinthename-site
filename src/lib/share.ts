// 공유 링크: 항목 목록을 주소의 # 뒤에 담는다(서버로 가지 않는다).
// "#v1=" + deflate-raw 압축 + base64url. 압축을 못 하는 브라우저는 "#v0=" + base64url(압축 없음).

import { decodeBase64Url, encodeBase64Url } from './base64url.ts';
import { parseItems, type ParsedItems } from './items.ts';

/** 읽을 # 부분의 최대 길이. 이보다 길면 풀어 보지 않는다. */
export const MAX_HASH_CHARS = 100_000;
/**
 * 풀었을 때의 최대 크기. 작은 링크가 아주 크게 풀리는 경우(압축 폭탄)를 막는다.
 * 항목 200개 × 400 코드 단위 × 3바이트(약 240KB)가 들어가게 256KB로 둔다.
 */
export const MAX_DECODED_BYTES = 256 * 1024;
/** 압축을 풀 때 입력을 이만큼씩 나눠 넣는다. 한 번에 크게 풀려 메모리를 많이 쓰지 않게. */
const INPUT_CHUNK = 1024;
/** 이보다 긴 링크는 "일부 앱이 자를 수 있다"고 알린다. */
export const LONG_LINK = 2000;

export interface StreamDeps {
  CompressionStream?: typeof CompressionStream | undefined;
  DecompressionStream?: typeof DecompressionStream | undefined;
}

export type DecodeError = 'version' | 'encoding' | 'corrupt' | 'too-large' | 'empty' | 'unsupported';

export type DecodeResult =
  | { kind: 'none' }
  | { kind: 'ok'; parsed: ParsedItems }
  | { kind: 'error'; reason: DecodeError };

function globalDeps(): StreamDeps {
  return { CompressionStream: globalThis.CompressionStream, DecompressionStream: globalThis.DecompressionStream };
}

/** 이 브라우저가 deflate-raw 압축을 지원하는지. 이름만 보지 않고 실제로 만들어 본다. */
export function canDeflateRaw(deps: StreamDeps = globalDeps()): boolean {
  const CS = deps.CompressionStream;
  if (typeof CS !== 'function') return false;
  try {
    new CS('deflate-raw');
    return true;
  } catch {
    return false;
  }
}

/** 바이트를 변환 스트림에 통과시킨다. 결과가 maxBytes를 넘으면 멈추고 null. */
async function pipeBytes(
  input: Uint8Array,
  transform: ReadableWritablePair<Uint8Array, Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array | null> {
  // 입력을 작게 나눠 필요할 때만 넣는다(pull). 결과를 읽는 쪽이 상한에서 멈추면 더 풀지 않는다.
  let at = 0;
  const source = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (at >= input.byteLength) {
          controller.close();
          return;
        }
        controller.enqueue(input.subarray(at, at + INPUT_CHUNK));
        at += INPUT_CHUNK;
      },
    },
    { highWaterMark: 0 },
  );
  const reader = source.pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.byteLength;
  }
  return out;
}

function asPair(stream: CompressionStream | DecompressionStream): ReadableWritablePair<Uint8Array, Uint8Array> {
  return stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>;
}

/** 항목 목록을 "#v1=…" 또는 "#v0=…"로 만든다. */
export async function encodeShare(items: readonly string[], deps: StreamDeps = globalDeps()): Promise<string> {
  const bytes = new TextEncoder().encode(items.join('\n'));
  const CS = deps.CompressionStream;
  if (CS && canDeflateRaw(deps)) {
    try {
      const packed = await pipeBytes(bytes, asPair(new CS('deflate-raw')), Number.POSITIVE_INFINITY);
      if (packed) return '#v1=' + encodeBase64Url(packed);
    } catch {
      // 압축에 실패하면 압축 없는 형식으로 만든다.
    }
  }
  return '#v0=' + encodeBase64Url(bytes);
}

function fail(reason: DecodeError): DecodeResult {
  return { kind: 'error', reason };
}

/** 주소의 # 부분을 읽는다. 오류를 던지지 않는다. 우리 형식이 아니면 { kind: 'none' }. */
export async function decodeShare(hash: string, deps: StreamDeps = globalDeps()): Promise<DecodeResult> {
  let h = hash.startsWith('#') ? hash.slice(1) : hash;
  // 앱이 "="를 "%3D"로 바꿔 보내는 경우도 받는다.
  if (!/^v\d+(=|%3d)/i.test(h)) return { kind: 'none' };
  if (h.length > MAX_HASH_CHARS) return fail('too-large');
  try {
    h = decodeURIComponent(h);
  } catch {
    return fail('encoding');
  }
  const eq = h.indexOf('=');
  const version = h.slice(1, eq);
  const payload = h.slice(eq + 1);
  const raw = decodeBase64Url(payload);
  if (!raw) return fail('encoding');

  let bytes: Uint8Array;
  if (version === '1') {
    const DS = deps.DecompressionStream;
    if (typeof DS !== 'function') return fail('unsupported');
    let stream: DecompressionStream;
    try {
      stream = new DS('deflate-raw');
    } catch {
      return fail('unsupported');
    }
    try {
      const out = await pipeBytes(raw, asPair(stream), MAX_DECODED_BYTES);
      if (!out) return fail('too-large');
      bytes = out;
    } catch {
      return fail('corrupt');
    }
  } else if (version === '0') {
    if (raw.byteLength > MAX_DECODED_BYTES) return fail('too-large');
    bytes = raw;
  } else {
    return fail('version');
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return fail('corrupt');
  }
  const parsed = parseItems(text);
  if (parsed.items.length === 0) return fail('empty');
  return { kind: 'ok', parsed };
}

/**
 * 공유 링크를 만들고, 받는 쪽이 정말 열 수 있는지 미리 풀어 본다.
 * 너무 커서 받는 쪽 상한에 걸리면 ok: false(복사하지 않고 알린다).
 */
export async function prepareShare(items: readonly string[], deps: StreamDeps = globalDeps()): Promise<{ hash: string; ok: boolean }> {
  const hash = await encodeShare(items, deps);
  const back = await decodeShare(hash, deps);
  const ok = back.kind === 'ok' && back.parsed.items.length === items.length && back.parsed.items.every((x, i) => x === items[i]);
  return { hash, ok };
}

/** 지금 페이지 주소에 공유 # 부분을 붙인 전체 링크. */
export function shareUrl(loc: { origin: string; pathname: string }, hash: string): string {
  return loc.origin + loc.pathname + hash;
}
