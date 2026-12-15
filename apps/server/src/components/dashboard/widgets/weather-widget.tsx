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
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground">Weather</CardTitle>
      </CardHeader>
      <CardContent>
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
                Add a household location in{" "}
                <Link href="/settings" className="underline">
                  Settings
                </Link>{" "}
                to see the forecast here.
              </>
            ) : (
              "Ask an admin to add a household location to see the forecast here."
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
