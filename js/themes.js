// Look of each stretch of levels: ground colour, light, weather and fog. Pure data, unit tested.
// Levels 1-2 are the dusk meadow, then every two levels moves on; every boss level is a blood moon.
export const THEMES = [
  { name: "DUSK MEADOW", ground: [0.5, 0.5, 0.5], ambient: [8, 12, 38], dark: 0, weather: "rain", fog: 0.55, storm: 1 },
  { name: "AUTUMN EVENING", ground: [0.78, 0.6, 0.4], ambient: [46, 20, 8], dark: -0.02, weather: "leaves", fog: 0.3, storm: 0 },
  { name: "MISTY NIGHT", ground: [0.34, 0.44, 0.58], ambient: [6, 10, 44], dark: 0.12, weather: "mist", fog: 0.85, storm: 0.3 },
  { name: "MUDDY STORM", ground: [0.58, 0.44, 0.34], ambient: [10, 10, 26], dark: 0.06, weather: "storm", fog: 0.4, storm: 5 },
];
export const BLOOD_MOON = { name: "BLOOD MOON", ground: [0.95, 0.34, 0.34], ambient: [96, 4, 10], dark: 0.1, weather: "embers", fog: 0.45, storm: 0.5 };

export const themeFor = (levelIndex, boss = false) =>
  boss ? BLOOD_MOON : THEMES[Math.floor(Math.max(0, levelIndex) / 2) % THEMES.length];
