const startsAt = Date.parse('2026-12-24T00:00:00+07:00');
const holidayHoursEnd = Date.parse('2027-01-02T00:00:00+07:00');
const cycleDuration = 60_000;
const scheduleDuration = 49_000;
const certificateCards = ['certificateCover', 'certificateIntro', 'certificateUses', 'certificateValue'] as const;
const holidayPosters = ['banniki', 'holidayHours', ...certificateCards] as const;
const regularPosters = ['banniki', ...certificateCards] as const;

export function getZelenogorskTvPromo(locationId: string, timestamp: number) {
  const elapsed = timestamp - startsAt;
  if (locationId !== '2' || elapsed < 0 || elapsed % cycleDuration < scheduleDuration) {
    return null;
  }

  const posters = timestamp < holidayHoursEnd ? holidayPosters : regularPosters;
  const cycleIndex = Math.floor(elapsed / cycleDuration);
  return posters[cycleIndex % posters.length] ?? null;
}
