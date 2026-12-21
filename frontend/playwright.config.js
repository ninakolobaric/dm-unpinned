import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:5173",
    // Aplikacija je namijenjena mobitelima, pa su to i zadane dimenzije.
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] }
      : {},
  },
});
