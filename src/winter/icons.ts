const paths: Record<string, string> = {
  play: "M7 4L20 12 7 20Z",
  start: "M22 2L15 22 11 13 2 9Z M11 13L22 2",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  clock: "M3 12A9 9 0 1 0 6 5L3 8M3 3V8H8M12 7V12L15 14",
  sliders:
    "M3 6H7M11 6H21M3 12H15M19 12H21M3 18H9M13 18H21M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M15 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M9 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  full: "M3 9V4H9M15 4H21V9M21 15V20H15M9 20H3V15",
  reduce: "M9 3V9H3M15 3V9H21M21 15H15V21M3 15H9V21",
  sound: "M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19",
  mute: "M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15",
  listen: "M3 14V12A9 9 0 0 1 21 12V14M3 14Q3 12 7 13V21Q3 21 3 19ZM21 14Q21 12 17 13V21Q21 21 21 19Z",
  phone: "M3 4L7 3L10 8L8 11Q10 15 14 16L16 14L21 17L20 21C10 22 1 11 3 4Z",
  close: "M5 5L19 19M19 5L5 19",
  next: "M9 5L16 12L9 19",
  back: "M15 5L8 12L15 19",
  menu: "M3 5H21M3 12H21M3 19H21",
  lock: "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17",
  pause: "M8 5V19M16 5V19",
  trash: "M9 5H22V19H9L2 12ZM12 9L18 15M12 15L18 9",
  disc: "M2 12A10 10 0 1 1 22 12A10 10 0 1 1 2 12M10 12A2 2 0 1 1 14 12A2 2 0 1 1 10 12M6 12Q6 7 11 6M18 12Q18 17 13 18",
  image: "M3 4H21V20H3ZM3 18L10 11L14 15L16 13L21 18M15 9A1 1 0 1 1 17 9A1 1 0 1 1 15 9",
  save: "M5 3H19V21L12 16L5 21Z",
  check: "M4 13L10 19L21 5",
};
export function icon(id: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[id] +
    '"/></svg>'
  );
}
export const wave =
  '<i class="wave">' +
  [3, 6, 10, 4, 12, 23, 8, 15, 28, 19, 7, 15, 5, 10, 4, 3]
    .map((n, i) => '<b style="height:' + n / 22 + "em;animation-delay:-" + i * 0.38 + 's"></b>')
    .join("") +
  "</i>";
