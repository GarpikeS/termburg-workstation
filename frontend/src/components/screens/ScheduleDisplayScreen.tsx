import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import '@/features/schedule/schedule.css';
import '@/features/schedule/scheduleDisplay.css';
import { CalendarDays, MapPin, Maximize2 } from 'lucide-react';
import { ScheduleError, ScheduleLoading, TermburgScheduleMark } from '@/features/schedule/SchedulePrimitives';
import { ScheduleTvEvent } from '@/features/schedule/ScheduleTvEvent';
import { ScheduleWaveClock } from '@/features/schedule/ScheduleWaveClock';
import { useSchedule } from '@/features/schedule/useSchedule';
import { useNow } from '@/features/schedule/useNow';
import {
  formatScheduleDate,
  getEventsForDate,
  getHighlightedItem,
  getNextScheduleDay,
  getRemainingScheduleItems,
  getZonedClock,
} from '@/features/schedule/scheduleTime';

import bannikiPoster from '@/assets/zelenogorsk-tv-banniki.jpg';
import holidayHoursPoster from '@/assets/zelenogorsk-tv-new-year-hours-2026.jpg';
import giftCertificatesPoster from '@/assets/zelenogorsk-tv-gift-certificates.jpg';
import hogwartsChinese from '@/assets/zelenogorsk-tv-hogwarts-chinese.png';
import hogwartsEnglish from '@/assets/zelenogorsk-tv-hogwarts-english.png';
import hogwartsFrenchGerman from '@/assets/zelenogorsk-tv-hogwarts-french-german.png';
import hogwartsMathRussian from '@/assets/zelenogorsk-tv-hogwarts-math-russian.png';
import { getHogwartsTvSlide, hogwartsTvLocationId } from '@/features/schedule/hogwartsTvSlide';
import { getZelenogorskTvPromo } from '@/features/schedule/zelenogorskTvPromo';

const LANDSCAPE_EVENT_LIMIT = 12;
const PORTRAIT_EVENT_LIMIT = 9;

type TvPromoPoster = {
  src: string;
  alt: string;
  crop?: readonly [x: number, y: number, width: number, height: number];
};
type TvPromoId = NonNullable<ReturnType<typeof getZelenogorskTvPromo> | ReturnType<typeof getHogwartsTvSlide>>;

const promoPosters: Record<TvPromoId, TvPromoPoster> = {
  banniki: { src: bannikiPoster, alt: 'Один банник равен одному рублю' },
  holidayHours: { src: holidayHoursPoster, alt: 'Праздничный график: 31 декабря до 18:00, 1 января с 12:00' },
  // Four separate panels in the supplied 1212 × 1298 image, excluding the white gutters.
  certificateCover: { src: giftCertificatesPoster, alt: 'Подарочный сертификат Термбурга', crop: [0, 0, 604, 647] },
  certificateIntro: { src: giftCertificatesPoster, alt: 'Что такое подарочный сертификат?', crop: [611, 0, 601, 647] },
  certificateUses: { src: giftCertificatesPoster, alt: 'На что можно потратить подарочный сертификат?', crop: [0, 652, 604, 646] },
  certificateValue: { src: giftCertificatesPoster, alt: 'Номинал сертификатов от 500 рублей', crop: [611, 652, 601, 646] },
  english: { src: hogwartsEnglish, alt: 'Хогвартс. Английский язык' },
  mathRussian: { src: hogwartsMathRussian, alt: 'Хогвартс. Математика и русский язык' },
  frenchGerman: { src: hogwartsFrenchGerman, alt: 'Хогвартс. Французский и немецкий языки' },
  chinese: { src: hogwartsChinese, alt: 'Хогвартс. Китайский язык' },
};
const promoSources = new Set(Object.values(promoPosters).map(poster => poster.src));

export function ScheduleDisplayScreen() {
  const { locationId = '1', layout } = useParams();
  const [portraitViewport, setPortraitViewport] = useState(() => window.matchMedia('(orientation: portrait)').matches);
  const displayLayout = layout === 'portrait' || layout === 'landscape'
    ? layout
    : portraitViewport ? 'portrait' : 'landscape';
  const displayEventLimit = displayLayout === 'portrait' ? PORTRAIT_EVENT_LIMIT : LANDSCAPE_EVENT_LIMIT;
  const { data, error } = useSchedule(5000);
  const now = useNow();
  const [fullscreenSupported, setFullscreenSupported] = useState(false);
  const [fullscreenActive, setFullscreenActive] = useState(false);
  const location = data?.locations.find(item => item.id === locationId) ?? data?.locations[0];
  const isZelenogorsk = location?.id === locationId && locationId === hogwartsTvLocationId;
  const timestamp = now.getTime();
  const promo = isZelenogorsk
    ? getHogwartsTvSlide(locationId, timestamp) ?? getZelenogorskTvPromo(locationId, timestamp)
    : null;
  const [readyPosters, setReadyPosters] = useState<Set<string>>(() => new Set());
  const activePoster = promo ? promoPosters[promo] : null;

  useEffect(() => {
    if (!isZelenogorsk) return;
    const images = Array.from(promoSources, src => {
      const image = new Image();
      image.onload = () => setReadyPosters(current => new Set(current).add(src));
      image.src = src;
      return image;
    });
    return () => {
      for (const image of images) image.onload = null;
    };
  }, [isZelenogorsk]);
  const clock = location ? getZonedClock(now, location.timezone) : null;
  const items = data && location && clock ? getEventsForDate(data, location.id, clock.dateKey) : [];
  const remainingItems = clock ? getRemainingScheduleItems(items, clock.minutes) : items;
  const nextScheduleDay = data && location && clock && remainingItems.length === 0
    ? getNextScheduleDay(data, location.id, clock.dateKey)
    : null;
  const displayedDateKey = nextScheduleDay?.dateKey ?? clock?.dateKey ?? '';
  const displayedItems = nextScheduleDay?.items ?? remainingItems;
  const showingFutureDay = Boolean(nextScheduleDay);
  const highlighted = clock
    ? getHighlightedItem(displayedItems, showingFutureDay ? -1 : clock.minutes)
    : null;
  const highlightedTime = highlighted?.item?.time ?? null;
  const visibleItems = displayedItems.slice(0, displayEventLimit);
  const dayIsFinished = items.length > 0 && remainingItems.length === 0;

  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)');
    const syncOrientation = () => setPortraitViewport(query.matches);
    query.addEventListener('change', syncOrientation);
    return () => query.removeEventListener('change', syncOrientation);
  }, []);

  const enterFullscreen = useCallback(async () => {
    if (document.fullscreenElement || !document.fullscreenEnabled) return;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // Browsers normally require a remote-control click or key press first.
    }
  }, []);

  useEffect(() => {
    const syncFullscreenState = () => {
      setFullscreenSupported(document.fullscreenEnabled);
      setFullscreenActive(Boolean(document.fullscreenElement));
    };
    const enterOnFirstInteraction = () => void enterFullscreen();

    syncFullscreenState();
    document.addEventListener('fullscreenchange', syncFullscreenState);
    window.addEventListener('pointerdown', enterOnFirstInteraction, { once: true });
    window.addEventListener('keydown', enterOnFirstInteraction, { once: true });
    void enterFullscreen();

    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      window.removeEventListener('pointerdown', enterOnFirstInteraction);
      window.removeEventListener('keydown', enterOnFirstInteraction);
    };
  }, [enterFullscreen]);

  if (error && !data) return <ScheduleError message={error} />;
  if (!data || !location || !clock) return <ScheduleLoading />;

  if (activePoster && readyPosters.has(activePoster.src)) {
    const crop = activePoster.crop;
    return (
      <div className="schedule-tv-stage">
        <div className={`schedule-tv-frame schedule-tv-frame--${displayLayout}`}>
          <div className="schedule-tv-promo">
            {crop ? (
              <svg role="img" aria-label={activePoster.alt} viewBox={crop.join(' ')}>
                <defs>
                  <clipPath id="schedule-tv-promo-crop">
                    <rect x={crop[0]} y={crop[1]} width={crop[2]} height={crop[3]} />
                  </clipPath>
                </defs>
                <image
                  href={activePoster.src}
                  xlinkHref={activePoster.src}
                  width={1212}
                  height={1298}
                  clipPath="url(#schedule-tv-promo-crop)"
                />
              </svg>
            ) : (
              <img src={activePoster.src} alt={activePoster.alt} />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="schedule-tv-stage">
      <div className={`schedule-tv-frame schedule-tv-frame--${displayLayout}`}>
        <div className="schedule-tv">
          <header className="schedule-tv__header">
            <div className="schedule-tv__title">
              <span>{showingFutureDay ? 'Ближайшие события в Термбурге' : 'Сегодня в Термбурге'}</span>
              <h1>Расписание<br /> мероприятий</h1>
              <p><MapPin aria-hidden="true" />{location.city}</p>
            </div>
            <TermburgScheduleMark />
            <div className="schedule-tv__clock">
              <ScheduleWaveClock hour={clock.hour} minute={clock.minute} />
              <span>{location.shortName}</span>
            </div>
          </header>

          <main className="schedule-tv__main">
            <div className="schedule-tv__date-line">
              <div><CalendarDays aria-hidden="true" /><span>{formatScheduleDate(displayedDateKey)}</span></div>
              <span>{visibleItems.length === displayedItems.length ? `${displayedItems.length} событий` : `Ближайшие ${visibleItems.length}`}</span>
            </div>
            <div className="schedule-tv__events">
              {visibleItems.length > 0 ? visibleItems.map(item => (
                <ScheduleTvEvent
                  key={`${item.id}-${item.occurrenceDate}`}
                  item={item}
                  highlighted={highlightedTime === item.time}
                  accessibilityLabel={highlightedTime === item.time ? `${highlighted?.status === 'now' ? 'Сейчас идёт' : 'Следующее событие'}: ${item.time}, ${item.title}, ${item.venue}` : undefined}
                />
              )) : (
                <div className="schedule-tv__empty">
                  <CalendarDays size={44} />
                  <h2>{dayIsFinished ? 'Все мероприятия на сегодня завершились' : 'На сегодня событий нет'}</h2>
                  <p>{dayIsFinished ? 'Будем ждать вас завтра.' : 'Отдыхайте и набирайтесь сил.'}</p>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
      {fullscreenSupported && !fullscreenActive ? (
        <button className="schedule-tv__fullscreen" type="button" onClick={() => void enterFullscreen()}>
          <Maximize2 size={22} />
          На весь экран
        </button>
      ) : null}
    </div>
  );
}
