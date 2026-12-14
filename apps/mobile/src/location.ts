export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};
async function timed<T>(task: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Timeout')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// Never use a failed or missing GPS result to open the catalog.
export async function resolveArea(
  locate: () => Promise<Fix>,
  describe: (point: { latitude: number; longitude: number }) => Promise<string>,
) {
  const { latitude, longitude, accuracy } = await timed(locate(), 15000);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    (accuracy != null &&
      (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 5000))
  )
    throw Error('No usable position');
  const lat = +latitude.toFixed(2),
    lng = +longitude.toFixed(2);
  const name = await timed(
    Promise.resolve().then(() => describe({ latitude: lat, longitude: lng })),
    1600,
  ).catch(() => '');
  return { name, lat, lng };
}
