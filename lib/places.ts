/** A selectable location returned by search or offered as a shortcut. */
export type Place = {
  id: number;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};

/** City shortcuts shown before the visitor types a search. */
export const CITY_SHORTCUTS: readonly Place[] = [
  {
    id: 1,
    name: "Delhi",
    region: "Delhi, India",
    latitude: 28.6139,
    longitude: 77.209,
  },
  {
    id: 2,
    name: "Gurugram",
    region: "Haryana, India",
    latitude: 28.4595,
    longitude: 77.0266,
  },
  {
    id: 3,
    name: "Noida",
    region: "Uttar Pradesh, India",
    latitude: 28.5355,
    longitude: 77.391,
  },
  {
    id: 4,
    name: "Mumbai",
    region: "Maharashtra, India",
    latitude: 19.076,
    longitude: 72.8777,
  },
  {
    id: 5,
    name: "Kolkata",
    region: "West Bengal, India",
    latitude: 22.5726,
    longitude: 88.3639,
  },
  {
    id: 6,
    name: "Lucknow",
    region: "Uttar Pradesh, India",
    latitude: 26.8467,
    longitude: 80.9462,
  },
];
