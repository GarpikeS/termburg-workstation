export const hogwartsTvLocationId = '2';

const slideOrder = ['english', 'mathRussian', 'frenchGerman', 'chinese'] as const;
const slotDuration = 15 * 60 * 1000;
const slideDuration = 20 * 1000;

export function getHogwartsTvSlide(locationId: string, timestamp: number) {
  if (locationId !== hogwartsTvLocationId || timestamp % slotDuration >= slideDuration) {
    return null;
  }

  const slot = Math.floor(timestamp / slotDuration);
  return slideOrder[slot % slideOrder.length] ?? null;
}
