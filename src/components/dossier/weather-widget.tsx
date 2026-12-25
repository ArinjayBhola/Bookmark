"use client";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, Cloud, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
interface Forecast {
  current_weather: {
    temperature: number;
    windspeed: number;
    winddirection: number;
    weathercode: number;
    time: string;
  };
  daily: {
    time: string[];
    weathercode: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    snowfall_sum?: number[];
    wind_speed_10m_max?: number[];
    wind_gusts_10m_max?: number[];
  };
  timezone?: string;
}
function conditions(code: number) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorms";
}
function weatherHeuristic(snow: number, wind: number, temp: number) {
  let score = 1;
  const reasons: string[] = [];
  if (snow >= 30) score = 5;
  else if (snow >= 15) score = 4;
  else if (snow >= 8) score = 3;
  else if (snow >= 3) score = 2;
  if (snow >= 3) reasons.push(`${snow.toFixed(1)} cm forecast snowfall`);
  if (wind >= 45) {
    score = Math.max(score, score >= 3 ? 5 : 4);
    reasons.push("Strong forecast wind");
  } else if (wind >= 25) {
    score = Math.max(score, score >= 2 ? score + 1 : 2);
    reasons.push("Elevated forecast wind");
  }
  if (temp >= 4 && snow > 0) {
    score = Math.min(5, score + 1);
    reasons.push("Warming with new snow");
  }
  return { score, reasons };
}
export function WeatherWidget({
  latitude,
  longitude,
  elevation,
}: {
  latitude: number;
  longitude: number;
  elevation?: number | null;
}) {
  const { data, isPending, isFetching, isError, refetch, dataUpdatedAt } =
    useQuery<Forecast>({
      // Version the cache key so a previously cached 7-day response is refetched.
      queryKey: ["weather", latitude, longitude, "16-day"],
      queryFn: async ({ signal }) => {
        const r = await fetch(
          `/api/weather?latitude=${latitude}&longitude=${longitude}`,
          { signal },
        );
        if (!r.ok) throw Error("Forecast unavailable");
        const result = await r.json();
        if (!result.current_weather || !result.daily)
          throw Error("Incomplete forecast");
        return result;
      },
      staleTime: 15 * 60 * 1000,
    });
  if (isPending)
    return (
      <p role="status" className="py-4 text-sm text-[var(--muted)]">
        Loading forecast…
      </p>
    );
  if (!data)
    return (
      <div
        role="alert"
        className="space-y-3 rounded border bg-[var(--surface)] p-4"
      >
        <p className="text-sm text-[var(--muted)]">
          Weather is currently unavailable. Try again when connected.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          Retry forecast
        </Button>
      </div>
    );
  const { current_weather: c, daily: d } = data;
  const snow = d.snowfall_sum?.[0];
  const wind = d.wind_speed_10m_max?.[0];
  const maxTemp = d.temperature_2m_max?.[0];
  const risk =
    snow != null && wind != null && maxTemp != null
      ? weatherHeuristic(snow, wind, maxTemp)
      : null;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <Cloud className="size-6 text-[var(--muted)]" />
            <span className="text-3xl font-medium tabular-nums">
              {c.temperature} °C
            </span>
            <span className="text-sm text-[var(--muted)]">
              {conditions(c.weathercode)}
            </span>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Model time {c.time.replace("T", " ")}
            {data.timezone ? ` · ${data.timezone}` : ""}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh weather"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw className={isFetching ? "animate-spin" : ""} />
        </Button>
      </div>
      <p className="flex items-center gap-2 text-sm">
        <Wind className="size-4 text-[var(--muted)]" />
        Wind {c.windspeed} km/h · {c.winddirection}°
      </p>
      {isError ? (
        <p role="status" className="text-sm text-[var(--danger)]">
          Refresh failed. Showing the last forecast received at{" "}
          {new Date(dataUpdatedAt).toLocaleTimeString()}.
        </p>
      ) : null}
      <div>
        <h3 className="mb-3 text-sm font-medium">
          {d.time.length > 1 ? `Next ${Math.min(15, d.time.length - 1)} days` : "Forecast"}
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {d.time.slice(1, 16).map((day, i) => (
            <div key={day} className="min-w-0 rounded border bg-[var(--surface)] p-2 font-sans">
              <p className="text-xs font-medium leading-5">
                {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </p>
              <p className="my-1 min-h-8 text-xs leading-4 text-[var(--muted)]">
                {conditions(d.weathercode[i + 1])}
              </p>
              <p className="whitespace-nowrap text-xs font-medium tabular-nums">
                {Math.round(d.temperature_2m_max[i + 1])}° / {Math.round(d.temperature_2m_min[i + 1])}°
              </p>
            </div>
          ))}
        </div>
      </div>
      {risk ? (
        <details className="rounded border bg-[var(--surface)] p-4">
          <summary className="text-sm font-medium">
            Snow & wind indicator · {risk.score}/5
          </summary>
          <div className="mt-3 space-y-2 text-sm text-[var(--muted)]">
            <p>
              Experimental weather heuristic based on forecast snowfall, wind,
              and temperature. This is not an official avalanche bulletin or a
              mountain safety assessment.
            </p>
            {risk.reasons.length ? (
              <ul className="list-inside list-disc">
                {risk.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p>
                No elevated inputs detected by this limited heuristic. Local
                hazards may still exist.
              </p>
            )}
            <p>
              Check local forecasts, avalanche bulletins, and route conditions
              before travelling.
            </p>
            <p>
              Today: {snow?.toFixed(1)} cm snowfall · peak gusts{" "}
              {d.wind_gusts_10m_max?.[0]?.toFixed(0) ?? "unavailable"} km/h
            </p>
          </div>
        </details>
      ) : null}
      <p className="text-xs leading-5 text-[var(--muted)]">
        Source:{" "}
        <a
          href="https://open-meteo.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          Open-Meteo
        </a>
        . Forecast at the saved coordinates
        {elevation != null
          ? `; saved elevation ${elevation.toLocaleString()} m`
          : ""}
        . Grid forecasts may differ from conditions on the route or summit.
      </p>
    </div>
  );
}
