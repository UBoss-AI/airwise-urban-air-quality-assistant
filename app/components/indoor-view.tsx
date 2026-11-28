import { ExternalLink, Home, Leaf, Wind } from "lucide-react";
import { IndoorCard, PageTitle } from "./cards";

const INDOOR_STEPS = [
  {
    title: "Stop indoor smoke",
    body: "Avoid smoking, incense and candles indoors. Use a kitchen exhaust that vents outdoors when cooking.",
  },
  {
    title: "Filter what you can",
    body: "A properly sized HEPA air cleaner can reduce indoor particles. Keep doors and windows closed during high outdoor pollution and replace filters as directed.",
  },
  {
    title: "Ventilate thoughtfully",
    body: "Open windows for a short period when outdoor air improves, if local conditions permit. Use the hourly outlook as a guide, not a guarantee.",
  },
  {
    title: "Try a low-cost box fan filter",
    body: "A well-built box fan with a suitable MERV-13 filter can help remove particles. Follow fan electrical safety guidance and keep it away from children.",
  },
] as const;

const GUIDANCE_SOURCES = [
  {
    label: "US EPA indoor air quality",
    href: "https://www.epa.gov/indoor-air-quality-iaq/improving-indoor-air-quality",
  },
  {
    label: "DIY air cleaners",
    href: "https://www.epa.gov/air-research/research-diy-air-cleaners-reduce-wildfire-smoke-indoors",
  },
] as const;

/** Evidence-based indoor air steps, ordered by impact and cost. */
export function IndoorView() {
  return (
    <>
      <PageTitle
        eyebrow="A HEALTHIER SPACE"
        title="Cleaner air starts at home"
        description="Simple, evidence-based steps before expensive purchases."
      />
      <div className="indoor-hero">
        <div>
          <span className="eyebrow">START HERE</span>
          <h2>Control the source first.</h2>
          <p>
            Cooking smoke, incense, candles and tobacco add pollution indoors.
            Reducing those sources often matters more than adding a gadget.
          </p>
        </div>
        <div className="indoor-illustration" aria-hidden="true">
          <Home size={86} strokeWidth={1.2} />
          <Wind size={28} />
        </div>
      </div>
      <div className="indoor-grid">
        {INDOOR_STEPS.map((step, index) => (
          <IndoorCard
            key={step.title}
            number={String(index + 1).padStart(2, "0")}
            title={step.title}
            body={step.body}
          />
        ))}
      </div>
      <div className="plant-note">
        <Leaf size={24} aria-hidden="true" />
        <div>
          <strong>What about air-purifying plants?</strong>
          <p>
            Spider plant, areca palm and snake plant are popular indoor choices.
            They do not replace ventilation or particle filtration; choose them
            for enjoyment, not as a smog remedy. Check pet safety before
            bringing a plant home.
          </p>
        </div>
      </div>
      <div className="source-line">
        Guidance:{" "}
        {GUIDANCE_SOURCES.map((source, index) => (
          <span key={source.href}>
            {index > 0 && " · "}
            <a href={source.href} target="_blank" rel="noopener noreferrer">
              {source.label} <ExternalLink size={13} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
        ))}
      </div>
    </>
  );
}
