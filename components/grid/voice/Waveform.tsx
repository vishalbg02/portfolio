const BARS = [0, 1, 2, 3, 4, 5, 6];

export const barHeight = (beat: number, i: number) => 25 + ((beat * 7 + i * 13 + i * i) % 9) * 9;

export function Waveform({ beat, label }: { beat: number; label: string }) {
  return (
    <span role="img" aria-label={label} data-waveform="" className="grid-wave">
      {BARS.map((i) => (
        <span key={i} style={{ height: `${barHeight(beat, i)}%` }} />
      ))}
    </span>
  );
}
