import {
  Compass,
  Home,
  MessageCircle,
  Wind,
  type LucideIcon,
} from "lucide-react";

export type Tab = "today" | "plan" | "home" | "ask";

export const NAV_ITEMS: readonly {
  id: Tab;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "today", label: "Today", icon: Home },
  { id: "plan", label: "My plan", icon: Compass },
  { id: "home", label: "Indoor air", icon: Wind },
  { id: "ask", label: "Ask Airwise", icon: MessageCircle },
];

/** Heading shown in the top bar for the active view. */
export function tabTitle(tab: Tab): string {
  if (tab === "today") return "Overview";
  return NAV_ITEMS.find((item) => item.id === tab)?.label ?? "Overview";
}
