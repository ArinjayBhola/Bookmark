"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Cloud, RefreshCw, Wind } from "lucide-react";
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

export function WeatherWidget({
  latitude,
  longitude,
  elevation,
}: {
  latitude: number;
  longitude: number;
  elevation?: number | null;
}) {
  const locationKey = `${latitude}:${longitude}`;
  const [expandedLocation, setExpandedLocation] = useState<string | null>(null);
  const showMore = expandedLocation === locationKey;

  const { data, isPending, isFetching, isError, refetch, dataUpdatedAt } =
    useQuery<Forecast>({
      queryKey: ["weather", latitude, longitude, "16-day"],
      queryFn: async ({ signal }) => {
        const response = await fetch(
          `/api/weather?latitude=${latitude}&longitude=${longitude}`,
          { signal },
        );
        if (!response.ok) throw Error("Forecast unavailable");
        const result = await response.json();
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
      <div role="alert" className="weather-unavailable">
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

  const { current_weather: current, daily } = data;
  const snow = daily.snowfall_sum?.[0];
  const forecastDays = daily.time.slice(1, 16);
  const visibleDays = showMore ? forecastDays : forecastDays.slice(0, 5);
  const [modelDate, modelTime] = current.time.split("T");
  const formattedModelDate = modelDate
    ? new Date(`${modelDate}T12:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <div className="weather-widget">
      <div className="weather-current">
        <div className="flex min-w-0 items-center gap-4">
          <span className="weather-current-icon" aria-hidden="true">
            <Cloud className="size-7" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-4xl font-semibold tracking-tight tabular-nums">
                {current.temperature}°
              </span>
              <span className="font-medium text-[var(--muted)]">
                {conditions(current.weathercode)}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--muted)]">Current conditions</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label="Refresh weather"
          disabled={isFetching}
          onClick={() => refetch()}
        >
          <RefreshCw className={isFetching ? "animate-spin" : ""} />
        </Button>
      </div>

      <div className="weather-metrics">
        <div className="weather-metric">
          <Wind className="size-4 shrink-0 text-[var(--muted)]" />
          <span><span className="text-[var(--muted)]">Wind</span> {current.windspeed} km/h · {current.winddirection}°</span>
        </div>
        <div className="weather-metric">
          <span className="text-[var(--muted)]">Today’s snowfall</span>
          <span className="font-semibold tabular-nums">{snow != null ? `${snow.toFixed(1)} cm` : "Unavailable"}</span>
        </div>
        <p className="weather-model-time">
          Updated {formattedModelDate}{modelTime ? `, ${modelTime.slice(0, 5)}` : ""}
          {data.timezone ? ` · ${data.timezone}` : ""}
        </p>
      </div>

      {isError ? (
        <p role="status" className="text-sm text-[var(--danger)]">
          Refresh failed. Showing the last forecast received at{" "}
          {new Date(dataUpdatedAt).toLocaleTimeString()}.
        </p>
      ) : null}

      <section aria-label="Weather forecast">
        <div className="weather-forecast-heading">
          <div>
            <h3>Forecast</h3>
            <p>{showMore ? "The next 15 days" : "The next 5 days"}</p>
          </div>
          <span className="weather-day-count">{visibleDays.length} days</span>
        </div>
        <div className="weather-days-grid">
          {visibleDays.map((day, index) => {
            const dayIndex = index + 1;
            return (
              <article className="weather-day-card" key={day}>
                <p className="weather-day-date">
                  {new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
                <p className="weather-day-condition">
                  {conditions(daily.weathercode[dayIndex])}
                </p>
                <p className="weather-day-temperature">
                  <strong>{Math.round(daily.temperature_2m_max[dayIndex])}°</strong>
                  <span>{Math.round(daily.temperature_2m_min[dayIndex])}°</span>
                </p>
              </article>
            );
          })}
        </div>
        {forecastDays.length > 5 ? (
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => setExpandedLocation(showMore ? null : locationKey)}
          >
            {showMore ? <ChevronUp /> : <ChevronDown />}
            {showMore ? "Show fewer days" : "Show me more · next 10 days"}
          </Button>
        ) : null}
      </section>

      <p className="text-xs leading-5 text-[var(--muted)]">
        Source: {" "}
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
