"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { wmoCodeToLabel } from "@/lib/weather/wmoCode";
import { celsiusToFahrenheit } from "@/lib/units/convert";
import { useUnits } from "@/lib/units/units-context";
import type { Forecast } from "@/lib/weather/getForecast";

export function WeatherWidget({ forecast, isAdmin }: { forecast: Forecast | null; isAdmin: boolean }) {
  const { temperatureUnit } = useUnits();

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-2">
        <CardTitle className="text-sm text-muted-foreground">Weather</CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto">
        {forecast ? (
          (() => {
            const { label, emoji } = wmoCodeToLabel(forecast.weatherCode);
            const displayTemp =
              temperatureUnit === "fahrenheit" ? celsiusToFahrenheit(forecast.temperatureC) : forecast.temperatureC;
            const unitLabel = temperatureUnit === "fahrenheit" ? "°F" : "°C";
            return (
              <div className="flex items-center gap-3">
                <span className="text-4xl" aria-hidden>
                  {emoji}
                </span>
                <div>
                  <p className="text-2xl font-medium tabular-nums">
                    {Math.round(displayTemp)}
                    {unitLabel}
                  </p>
                  <p className="text-sm text-muted-foreground">{label}</p>
                </div>
              </div>
            );
          })()
        ) : (
          <p className="text-sm text-muted-foreground">
            {isAdmin ? (
              <>
                Set your location in{" "}
                <Link href="/settings" className="underline">
                  Settings
                </Link>
              </>
            ) : (
              "Ask an admin to set your location"
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
