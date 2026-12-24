export function feedTreatY(
  elapsed: number,
  index: number,
  lift: number,
  reducedMotion: boolean,
): number {
  return (
    310 -
    (reducedMotion ? 0 : lift) +
    (reducedMotion ? 0 : Math.sin(elapsed * 5 + index) * 5)
  );
}
