"use client";

import { Check } from "lucide-react";
import { profileSchema, type Profile } from "@/lib/profile";
import { Modal } from "./modal";

type Option<T extends string> = { value: T; label: string };

const HOUSEHOLD_OPTIONS: Option<Profile["household"]>[] = [
  { value: "adults", label: "Adults" },
  { value: "children", label: "Children at home" },
  { value: "older-adults", label: "Older adults" },
  { value: "mixed", label: "Mixed family" },
];
const COMMUTE_OPTIONS: Option<Profile["commute"]>[] = [
  { value: "car", label: "Petrol car" },
  { value: "two-wheeler", label: "Two-wheeler" },
  { value: "transit", label: "Metro or bus" },
  { value: "walk", label: "Walk or cycle" },
  { value: "home", label: "Work from home" },
];
const ACTIVITY_OPTIONS: Option<Profile["activity"]>[] = [
  { value: "none", label: "None planned" },
  { value: "walk", label: "Walking" },
  { value: "run", label: "Running" },
  { value: "cycle", label: "Cycling" },
];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MAX_ONE_WAY_KM = profileSchema.shape.oneWayKm.maxValue ?? 150;

/** Keeps a typed distance inside the range the profile schema accepts. */
export function clampDistance(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_ONE_WAY_KM, Math.max(0, value));
}

function SelectField<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const HOUR_OPTIONS = HOURS.map((hour) => ({
  value: hour,
  label: `${hour.toString().padStart(2, "0")}:00`,
}));

/** Household, commute and activity preferences; changes apply immediately. */
export function SettingsDialog({
  profile,
  onChange,
  onClose,
}: {
  profile: Profile;
  onChange: <K extends keyof Profile>(key: K, value: Profile[K]) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      eyebrow="MAKE IT YOURS"
      title="Your everyday details"
      description="Your choices stay in this browser."
      className="settings-modal"
      onClose={onClose}
    >
      <div className="settings-form">
        <SelectField
          label="Who is in your household?"
          value={profile.household}
          options={HOUSEHOLD_OPTIONS}
          onChange={(value) =>
            onChange("household", value as Profile["household"])
          }
        />
        <SelectField
          label="Usual commute"
          value={profile.commute}
          options={COMMUTE_OPTIONS}
          onChange={(value) => onChange("commute", value as Profile["commute"])}
        />
        <label>
          One-way commute distance (km)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max={MAX_ONE_WAY_KM}
            value={profile.oneWayKm}
            onChange={(event) =>
              onChange("oneWayKm", clampDistance(Number(event.target.value)))
            }
          />
        </label>
        <div className="field-pair">
          <SelectField
            label="Leave from"
            value={profile.departStart}
            options={HOUR_OPTIONS}
            onChange={(value) => onChange("departStart", Number(value))}
          />
          <SelectField
            label="Until"
            value={profile.departEnd}
            options={HOUR_OPTIONS}
            onChange={(value) => onChange("departEnd", Number(value))}
          />
        </div>
        <SelectField
          label="Outdoor activity"
          value={profile.activity}
          options={ACTIVITY_OPTIONS}
          onChange={(value) =>
            onChange("activity", value as Profile["activity"])
          }
        />
      </div>
      <button type="button" className="primary-button" onClick={onClose}>
        Save my plan <Check size={17} aria-hidden="true" />
      </button>
    </Modal>
  );
}
