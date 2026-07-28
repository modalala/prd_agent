import { useEffect, useState } from 'react';
import { TapeTitle } from './TapeTitle';

type WeatherInfo = { label: string; icon: WeatherIcon };

type WeatherIcon = 'clear' | 'partly-cloudy' | 'cloudy' | 'overcast' | 'fog' | 'drizzle' | 'rain' | 'freezing-rain' | 'snow' | 'showers' | 'heavy-rain' | 'thunderstorm';

const WMO_CODE_MAP: Record<number, WeatherInfo> = {
  0: { label: '晴', icon: 'clear' },
  1: { label: '少云', icon: 'partly-cloudy' },
  2: { label: '多云', icon: 'cloudy' },
  3: { label: '阴', icon: 'overcast' },
  45: { label: '雾', icon: 'fog' },
  48: { label: '雾凇', icon: 'fog' },
  51: { label: '小毛雨', icon: 'drizzle' },
  53: { label: '毛雨', icon: 'drizzle' },
  55: { label: '大毛雨', icon: 'drizzle' },
  56: { label: '冻毛雨', icon: 'freezing-rain' },
  57: { label: '强冻毛雨', icon: 'freezing-rain' },
  61: { label: '小雨', icon: 'rain' },
  63: { label: '中雨', icon: 'rain' },
  65: { label: '大雨', icon: 'heavy-rain' },
  66: { label: '冻雨', icon: 'freezing-rain' },
  67: { label: '强冻雨', icon: 'freezing-rain' },
  71: { label: '小雪', icon: 'snow' },
  73: { label: '中雪', icon: 'snow' },
  75: { label: '大雪', icon: 'snow' },
  77: { label: '雪粒', icon: 'snow' },
  80: { label: '阵雨', icon: 'showers' },
  81: { label: '强阵雨', icon: 'showers' },
  82: { label: '暴雨', icon: 'heavy-rain' },
  85: { label: '阵雪', icon: 'snow' },
  86: { label: '强阵雪', icon: 'snow' },
  95: { label: '雷暴', icon: 'thunderstorm' },
  96: { label: '雷暴伴冰雹', icon: 'thunderstorm' },
  99: { label: '强雷暴伴冰雹', icon: 'thunderstorm' },
};

const FALLBACK: WeatherInfo = { label: '晴', icon: 'clear' };
const CACHE_KEY = 'ai-weather-cache-v2';

type State =
  | { kind: 'loading' }
  | {
      kind: 'ok';
      label: string;
      icon: WeatherIcon;
      temp: number;
      tempMin: number;
      tempMax: number;
      humidity: number;
    }
  | { kind: 'fallback' };

type CacheEntry = {
  lat: number;
  lon: number;
  label: string;
  icon: WeatherIcon;
  temp: number;
  tempMin: number;
  tempMax: number;
  humidity: number;
};

function readCache(): CacheEntry | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed.lat !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(data: CacheEntry) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function humidityLabel(h: number): string {
  if (h < 40) return '偏干';
  if (h < 70) return '适宜';
  if (h < 85) return '偏湿';
  return '潮湿';
}

// Inline lucide-style icons (no extra dependency). 24x24 viewBox,
// stroke=currentColor, scaled via className.
function WeatherIconSvg({ name, className }: { name: WeatherIcon; className?: string }) {
  switch (name) {
    case 'clear':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" /><path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" /><path d="M20 12h2" />
          <path d="m4.93 19.07 1.41-1.41" /><path d="m17.66 6.34 1.41-1.41" />
        </svg>
      );
    case 'partly-cloudy':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 2v2" /><path d="m4.93 4.93 1.41 1.41" />
          <path d="M20 12h2" /><path d="m19.07 4.93-1.41 1.41" />
          <path d="M15.947 12.65a4 4 0 0 0-5.925-4.128" />
          <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />
        </svg>
      );
    case 'cloudy':
    case 'overcast':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
        </svg>
      );
    case 'fog':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 8h18" /><path d="M3 12h18" /><path d="M3 16h12" />
        </svg>
      );
    case 'drizzle':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 13H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          <path d="M9 18v2" /><path d="M13 18v2" />
        </svg>
      );
    case 'rain':
    case 'showers':
    case 'heavy-rain':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 13H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          <path d="M9 18v2" /><path d="M13 18v2" /><path d="M17 18v2" />
        </svg>
      );
    case 'snow':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 13H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          <path d="m9 18 1 1" /><path d="m13 18 1 1" /><path d="m17 18 1 1" />
        </svg>
      );
    case 'freezing-rain':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 13H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          <path d="m9 18 1 1" /><path d="m13 18 1 1" />
        </svg>
      );
    case 'thunderstorm':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M17.5 13H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
          <path d="m13 16-3 5h4l-3 5" />
        </svg>
      );
    default:
      return null;
  }
}

function DropletIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

export function WeatherWidget() {
  const [state, setState] = useState<State>(() => {
    const cache = readCache();
    if (cache) {
      return {
        kind: 'ok',
        label: cache.label,
        icon: cache.icon,
        temp: cache.temp,
        tempMin: cache.tempMin,
        tempMax: cache.tempMax,
        humidity: cache.humidity,
      };
    }
    return { kind: 'loading' };
  });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!('geolocation' in navigator)) {
        if (!cancelled) setState({ kind: 'fallback' });
        return;
      }

      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 5000,
          maximumAge: 10 * 60 * 1000,
        });
      }).catch(() => null);

      if (!pos) {
        if (!cancelled) setState({ kind: 'fallback' });
        return;
      }

      const { latitude, longitude } = pos.coords;
      const cache = readCache();
      if (cache && Math.abs(cache.lat - latitude) < 0.5 && Math.abs(cache.lon - longitude) < 0.5) {
        if (!cancelled) {
          setState({
            kind: 'ok',
            label: cache.label,
            icon: cache.icon,
            temp: cache.temp,
            tempMin: cache.tempMin,
            tempMax: cache.tempMax,
            humidity: cache.humidity,
          });
        }
        return;
      }

      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        const code: number = data?.current?.weather_code ?? 0;
        const temp: number = Math.round(data?.current?.temperature_2m ?? 20);
        const humidity: number = Math.round(data?.current?.relative_humidity_2m ?? 60);
        const tempMax: number = Math.round(data?.daily?.temperature_2m_max?.[0] ?? temp + 5);
        const tempMin: number = Math.round(data?.daily?.temperature_2m_min?.[0] ?? temp - 5);
        const info = WMO_CODE_MAP[code] ?? FALLBACK;
        writeCache({
          lat: latitude,
          lon: longitude,
          label: info.label,
          icon: info.icon,
          temp,
          tempMin,
          tempMax,
          humidity,
        });
        if (!cancelled) {
          setState({ kind: 'ok', label: info.label, icon: info.icon, temp, tempMin, tempMax, humidity });
        }
      } catch {
        if (!cancelled) setState({ kind: 'fallback' });
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  let content: React.ReactNode;
  if (state.kind === 'loading') {
    content = <div className="text-base font-semibold text-[#8a8578]">加载天气…</div>;
  } else if (state.kind === 'fallback') {
    content = (
      <>
        <div className="grid grid-cols-[64px_1fr] items-center gap-3">
          <div className="flex justify-center">
            <WeatherIconSvg name={FALLBACK.icon} className="h-16 w-16 text-[#8d99a6]" />
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="text-lg font-semibold">{FALLBACK.label}</div>
            <div className="text-5xl font-black leading-none">
              20<span className="align-top text-3xl font-bold">℃</span>
            </div>
            <div className="text-base font-semibold">15℃ ~ 25℃</div>
          </div>
        </div>
        <div className="mx-auto flex w-fit items-center gap-2 rounded-full bg-[#eadfcb] px-3 py-1.5 text-base font-bold">
          <span className="flex items-center gap-1.5">
            <DropletIcon className="h-4 w-4 text-[#42a5f5]" />
            湿度 60%
          </span>
          <span className="text-[#8a8578]">适宜</span>
        </div>
      </>
    );
  } else {
    content = (
      <>
        <div className="grid grid-cols-[64px_1fr] items-center gap-3">
          <div className="flex justify-center">
            <WeatherIconSvg name={state.icon} className="h-16 w-16 text-[#8d99a6]" />
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="text-lg font-semibold">{state.label}</div>
            <div className="text-5xl font-black leading-none">
              {state.temp}
              <span className="align-top text-3xl font-bold">℃</span>
            </div>
            <div className="text-base font-semibold">
              {state.tempMin}℃ ~ {state.tempMax}℃
            </div>
          </div>
        </div>
        <div className="mx-auto flex w-fit items-center gap-2 rounded-full bg-[#eadfcb] px-3 py-1.5 text-base font-bold">
          <span className="flex items-center gap-1.5">
            <DropletIcon className="h-4 w-4 text-[#42a5f5]" />
            湿度 {state.humidity}%
          </span>
          <span className="text-[#8a8578]">{humidityLabel(state.humidity)}</span>
        </div>
      </>
    );
  }

  return (
    <div
      className="relative flex h-56 w-60 flex-col items-center justify-center gap-3 rounded-xl bg-[#f7f3df] p-5 text-[#5f432d] shadow-[0_8px_18px_rgba(114,93,66,0.22)] transition-all duration-300 ease-in-out"
      style={{ fontFamily: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif' }}
    >
      <TapeTitle text="当前位置天气" />
      <div className="mt-4 flex flex-col items-center gap-3">{content}</div>
    </div>
  );
}
