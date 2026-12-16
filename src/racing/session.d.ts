export type RaceMode = 'ready' | 'countdown' | 'running' | 'paused' | 'finished' | 'error';
export type Hud = {
  mode: RaceMode;
  count: number;
  go: boolean;
  speed: number;
  lap: number;
  rank: number;
  time: number;
  wrong: boolean;
  drift: boolean;
  driftMeter: number;
  boosts: number;
  boost: number;
  airborne: boolean;
  impact: number;
  dots: number[][];
  results: { id: number; time: number | null; rank: number }[];
};
export function createSession(host: HTMLElement, onHud: (hud: Hud) => void): {
  begin(): void; main(): void; pause(): void; boost(): void; mute(value: boolean): void; dispose(): void;
};
