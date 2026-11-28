import { formatHour, type AirHour } from "@/lib/air";

const MIN_BAR_HEIGHT_PERCENT = 8;

/** One-sentence text alternative describing the forecast range. */
export function describeForecast(hours: AirHour[]): string {
  if (!hours.length) return "No forecast available.";
  const lowest = hours.reduce((a, b) => (b.pm25 < a.pm25 ? b : a));
  const highest = hours.reduce((a, b) => (b.pm25 > a.pm25 ? b : a));
  return (
    `Hourly PM2.5 forecast for the next ${hours.length} hours. ` +
    `Lowest ${Math.round(lowest.pm25)} µg/m³ at ${formatHour(lowest.time)}, ` +
    `highest ${Math.round(highest.pm25)} µg/m³ at ${formatHour(highest.time)}.`
  );
}

/**
 * Bar chart of forecast PM2.5. The bars are exposed to assistive technology
 * as a single labelled image, with the exact values in a visually hidden
 * table so the chart never relies on sight or colour alone.
 */
export function ForecastChart({ hours }: { hours: AirHour[] }) {
  const max = Math.max(...hours.map((hour) => hour.pm25), 1);
  return (
    <>
      <div
        className="bar-chart"
        role="img"
        aria-label={describeForecast(hours)}
      >
        {hours.map((hour) => (
          <div
            className="bar-column"
            key={hour.time}
            title={`${formatHour(hour.time)}: ${Math.round(hour.pm25)} µg/m³`}
          >
            <div className="bar-track">
              <div
                className="bar"
                style={{
                  height:
                    Math.max(MIN_BAR_HEIGHT_PERCENT, (hour.pm25 / max) * 100) +
                    "%",
                }}
              />
            </div>
            <span>{formatHour(hour.time).replace(" ", "")}</span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>Hourly PM2.5 forecast in µg/m³</caption>
        <thead>
          <tr>
            <th scope="col">Hour (IST)</th>
            <th scope="col">PM2.5 µg/m³</th>
          </tr>
        </thead>
        <tbody>
          {hours.map((hour) => (
            <tr key={hour.time}>
              <th scope="row">{formatHour(hour.time)}</th>
              <td>{Math.round(hour.pm25)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
