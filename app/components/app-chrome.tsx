import {
  ChevronDown,
  MapPin,
  Settings2,
  ShieldCheck,
  Sparkles,
  Wind,
} from "lucide-react";
import { NAV_ITEMS, tabTitle, type Tab } from "./navigation";

type NavProps = { tab: Tab; onNavigate: (tab: Tab) => void };

/** Desktop sidebar with the primary navigation and preferences shortcut. */
export function Sidebar({
  tab,
  onNavigate,
  onOpenSettings,
}: NavProps & { onOpenSettings: () => void }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Wind size={21} strokeWidth={2.2} aria-hidden="true" />
        </div>
        <div>
          <strong>airwise</strong>
          <span>Clearer days, together.</span>
        </div>
      </div>
      <div className="nav-label" aria-hidden="true">
        YOUR SPACE
      </div>
      <nav aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={"nav-item " + (tab === id ? "active" : "")}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
            {id === "ask" && (
              <Sparkles size={13} className="nav-sparkle" aria-hidden="true" />
            )}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <div className="note-icon">
            <ShieldCheck size={17} aria-hidden="true" />
          </div>
          <strong>Small changes add up.</strong>
          <p>Your plan follows your location and daily life.</p>
        </div>
        <button
          type="button"
          className="sidebar-settings"
          onClick={onOpenSettings}
        >
          <Settings2 size={17} aria-hidden="true" /> Your preferences{" "}
          <ChevronDown size={15} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}

/** Top bar with the current view name, location picker and preferences. */
export function TopBar({
  tab,
  city,
  onOpenLocation,
  onOpenSettings,
}: {
  tab: Tab;
  city: string;
  onOpenLocation: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <header className="topbar">
      <div className="mobile-brand">
        <div className="brand-mark">
          <Wind size={18} aria-hidden="true" />
        </div>
        <strong>airwise</strong>
      </div>
      <span className="breadcrumb">{tabTitle(tab)}</span>
      <div className="top-actions">
        <button
          type="button"
          className="location-button"
          aria-haspopup="dialog"
          aria-label={`Change location, currently ${city}`}
          onClick={onOpenLocation}
        >
          <MapPin size={16} aria-hidden="true" />
          <span>{city}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-haspopup="dialog"
          aria-label="Open preferences"
          onClick={onOpenSettings}
        >
          <Settings2 size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

/** Bottom navigation shown on small screens. */
export function MobileNav({ tab, onNavigate }: NavProps) {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button
          type="button"
          key={id}
          className={tab === id ? "active" : ""}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onNavigate(id)}
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

/** Data attribution shown under every view. */
export function Footer() {
  return (
    <footer className="footer">
      <span>Airwise · Made for clearer decisions</span>
      <span>
        Air data:{" "}
        <a
          href="https://snapdata.dev/docs/datasets/aqi/"
          target="_blank"
          rel="noopener noreferrer"
        >
          CPCB via data.gov.in / Snapdata
          <span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        · station PM₂.₅ ·{" "}
        <a
          href="https://open-meteo.com/en/docs/air-quality-api"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open-Meteo / CAMS
          <span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        · modelled US AQI forecast
      </span>
    </footer>
  );
}
