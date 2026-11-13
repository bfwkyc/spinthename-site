// 소리: 파일 없이 Web Audio로 짧은 "딸깍"과 멈춤 소리를 만든다(라이선스 문제가 없다).
// 오디오는 사용자가 누른 순간(unlock) 안에서만 만든다. 브라우저의 자동 재생 규칙 때문이다.

export interface TickGate {
  /** 회전 시작 때 지금 칸 번호를 알려 준다(시작하자마자 소리가 나지 않게). */
  prime(index: number): void;
  /** 칸 번호가 바뀌었고 minMs 이상 지났으면 true. */
  check(now: number, index: number): boolean;
}

/** 칸 200개면 처음에 초당 수백 번 경계를 지나므로 소리 횟수를 줄인다(minMs 45 = 초당 약 22번). */
export function createTickGate(minMs = 45): TickGate {
  let lastIndex = Number.NaN;
  let lastAt = Number.NEGATIVE_INFINITY;
  return {
    prime(index) {
      lastIndex = index;
      lastAt = Number.NEGATIVE_INFINITY;
    },
    check(now, index) {
      if (index === lastIndex) return false;
      lastIndex = index;
      if (now - lastAt < minMs) return false;
      lastAt = now;
      return true;
    },
  };
}

export interface Sound {
  readonly supported: boolean;
  unlock(): void;
  tick(): void;
  chime(): void;
}

type AudioCtor = new () => AudioContext;

export function createSound(): Sound {
  const g = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  let ctx: AudioContext | null = null;

  function beep(freq: number, startIn: number, length: number, peak: number, type: OscillatorType): void {
    if (!ctx || ctx.state !== 'running') return;
    try {
      const t0 = ctx.currentTime + startIn;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length + 0.02);
    } catch {
      // 소리를 못 내도 돌림판은 그대로 쓴다.
    }
  }

  return {
    supported: typeof Ctor === 'function',
    unlock() {
      if (!Ctor) return;
      try {
        if (!ctx) ctx = new Ctor();
        if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
      } catch {
        ctx = null;
      }
    },
    tick() {
      beep(1500, 0, 0.025, 0.2, 'triangle');
    },
    /** 결과 소리: 높은 "솔" 한 음만 바로 울린다(2026-11-13 전에는 "도"에 이어 0.12초 뒤 "솔"의 두 음이었다). */
    chime() {
      beep(783.99, 0, 0.28, 0.16, 'sine');
    },
  };
}
