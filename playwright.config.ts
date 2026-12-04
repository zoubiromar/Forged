import { defineConfig, devices } from "@playwright/test";

const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:5180",
    trace: "retain-on-failure",
    ...(executablePath ? { launchOptions: { executablePath } } : { channel: "chrome" }),
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], ...(executablePath ? { launchOptions: { executablePath } } : { channel: "chrome" }) } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "npx vite --port 5180 --strictPort",
    url: "http://localhost:5180",
    reuseExistingServer: true,
  },
});
