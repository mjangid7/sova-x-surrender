import Svg, { Path } from "react-native-svg";

/** Line icons drawn on a 24-point grid, so they stay crisp at any size. */
const paths = {
  sun: "M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  book: "M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z",
  sprout: "M12 21v-9M12 12C12 8 9 5 4 5c0 4 3 7 8 7zM12 10c0-3 2.5-6 8-6 0 4-3 6-8 6z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  lock: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
  chevron: "M9 6l6 6-6 6",
  back: "M15 6l-6 6 6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l5 5 9-10",
  home: "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6",
  trip: "M3 20l6-10 4 6 3-4 5 8zM17 4a2 2 0 1 1 0 4a2 2 0 1 1 0-4",
  family:
    "M7 5a3 3 0 1 1 0 6a3 3 0 1 1 0-6M17 5a3 3 0 1 1 0 6a3 3 0 1 1 0-6M2 20c0-3 2-5 5-5s5 2 5 5M12 20c0-3 2-5 5-5s5 2 5 5",
  wallet: "M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2",
  letter: "M4 5h16v14H4zM4 5l8 7 8-7",
  wrench: "M14 6a4 4 0 0 0-5 5l-6 6 3 3 6-6a4 4 0 0 0 5-5l-2 2-3-1-1-3z",
  dice: "M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M15.5 8.5h.01M8.5 15.5h.01M12 12h.01",
  deal: "M9 12l2 2 4-4M5 4h14v16H5z",
  photo: "M4 6h16v12H4zM4 15l5-4 4 3 3-2 4 3",
  flame: "M12 21c-4 0-7-3-7-7 0-4 4-6 4-11 3 2 5 5 5 8 1-1 2-2 2-4 2 2 3 4 3 7 0 4-3 7-7 7z",
  target: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8M12 12h.01",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  chat: "M4 5h16v11H9l-5 4z",
  settings:
    "M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6M19 12l2-1-1-3-2 .5-1.5-1.5L17 5l-3-1-1 2h-2L10 4 7 5l.5 2L6 8.5 4 8l-1 3 2 1v0l-2 1 1 3 2-.5L7.5 17 7 19l3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3z",
  plus: "M12 5v14M5 12h14",
  wind: "M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  clock: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 7v5l3 2",
  moon: "M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z",
  compass: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M15.5 8.5l-2 5-5 2 2-5z",
  flower:
    "M12 8a3 3 0 1 1 0 .01M12 14v7M9 18c-2 0-4-1-4-3 2 0 4 1 4 3zM12 5a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  people: "M9 10a5 5 0 1 1 0-.01M15 14a5 5 0 1 1 0-.01",
  match: "M8 12a4 4 0 1 1 0-.01M16 12a4 4 0 1 1 0-.01",
  scale: "M12 4v16M5 20h14M5 8h14M5 8l-3 6h6zM19 8l-3 6h6z",
  quote: "M6 17c2 0 4-2 4-5V7H5v5h3M15 17c2 0 4-2 4-5V7h-5v5h3",
  play: "M8 5l11 7-11 7z",
  stop: "M7 7h10v10H7z",
  pause: "M8 6v12M16 6v12",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 22,
  color,
  stroke = 2,
  fill = false,
}: {
  name: IconName;
  size?: number;
  color: string;
  stroke?: number;
  fill?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={fill ? color : "none"}
      />
    </Svg>
  );
}
