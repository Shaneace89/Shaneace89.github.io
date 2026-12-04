import { useEffect, useState } from 'react';

const FORECAST_URL =
  'https://api.open-meteo.com/v1/forecast' +
  '?latitude=30.2672&longitude=-97.7431' +
  '&hourly=temperature_2m,precipitation,weather_code' +
  '&temperature_unit=fahrenheit&timezone=America%2FChicago';
const WEATHER_CACHE_KEY = 'austin-hourly-weather';
const WEATHER_CACHE_MS = 30 * 60 * 1000;

function getWeatherLabel(code) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Mostly clear';
  if (code === 3) return 'Cloudy';
  if (code >= 45 && code <= 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorms';
  return 'Mixed weather';
}

function formatHour(time) {
  const hour = Number(time.split('T')[1]?.slice(0, 2));
  if (!Number.isInteger(hour)) return time;
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return `${hour % 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

export default function TrackWeather() {
  const [hours, setHours] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);

    async function loadForecast() {
      try {
        try {
          const cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || 'null');
          if (
            cached &&
            Number.isFinite(cached.timestamp) &&
            Date.now() - cached.timestamp < WEATHER_CACHE_MS &&
            Array.isArray(cached.hours)
          ) {
            setHours(cached.hours);
            setStatus('ready');
            return;
          }
        } catch {
          // Continue to the API if cached data cannot be read.
        }

        const response = await fetch(FORECAST_URL, { signal: controller.signal });
        if (!response.ok) throw new Error('Weather request failed');

        const data = await response.json();
        const hourly = data?.hourly;
        if (
          !Array.isArray(hourly?.time) ||
          !Array.isArray(hourly?.temperature_2m) ||
          !Array.isArray(hourly?.weather_code)
        ) {
          throw new Error('Weather data was invalid');
        }

        const austinParts = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'America/Chicago',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          hourCycle: 'h23',
        }).formatToParts(new Date());
        const part = (type) => austinParts.find((item) => item.type === type)?.value;
        const austinNow = `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:00`;
        const startIndex = Math.max(
          0,
          hourly.time.findIndex((time) => time >= austinNow),
        );
        const nextHours = hourly.time
          .slice(startIndex, startIndex + 4)
          .map((time) => {
            const index = hourly.time.indexOf(time);
            return {
              time,
              temperature: hourly.temperature_2m[index],
              weatherCode: hourly.weather_code[index],
            };
          });

        setHours(nextHours);
        setStatus('ready');
        try {
          localStorage.setItem(
            WEATHER_CACHE_KEY,
            JSON.stringify({ timestamp: Date.now(), hours: nextHours }),
          );
        } catch {
          // The forecast still works if browser storage is unavailable.
        }
      } catch {
        if (!cancelled) setStatus('error');
      }
    }

    loadForecast();

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  if (status === 'loading') {
    return (
      <p className="rounded-lg border border-white/10 bg-slate-950/40 p-3 text-center text-xs text-gray-400">
        Checking weather...
      </p>
    );
  }

  if (status === 'error' || hours.length === 0) {
    return (
      <p className="rounded-lg border border-white/10 bg-slate-950/40 p-3 text-center text-xs text-gray-400">
        Weather unavailable
      </p>
    );
  }

  return (
    <section aria-label="Austin hourly forecast">
      <h2 className="mb-3 font-[Raleway] text-xs font-bold uppercase tracking-widest text-gray-300">
        Austin · Next 4 hours
      </h2>
      <div className="grid grid-cols-4 gap-2 text-center text-xs">
        {hours.map((hour) => (
          <div
            key={hour.time}
            className="rounded-lg border border-white/10 bg-slate-950/40 p-2"
          >
            <p className="font-bold text-gray-300">
              {formatHour(hour.time)}
            </p>
            <p className="font-semibold text-white">{hour.temperature}°F</p>
            <p className="truncate text-[11px] text-gray-400" title={getWeatherLabel(hour.weatherCode)}>
              {getWeatherLabel(hour.weatherCode)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
