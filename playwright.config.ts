import { defineConfig, devices } from '@playwright/test';

// The project has no @types/node (browser game); type the few Node bits this file uses.
interface NodeBits {
  env: Record<string, string | undefined>;
  getBuiltinModule(id: 'node:fs'): { existsSync(path: string): boolean };
}
const proc = (globalThis as unknown as { process: NodeBits }).process;
const existsSync = (path: string): boolean => proc.getBuiltinModule('node:fs').existsSync(path);

/**
 * Chromium only. Uses Playwright's bundled Chromium when installed (`npx playwright install
 * chromium`); otherwise a local Chromium-based browser from PW_CHROMIUM_PATH or a known path.
 */
const FALLBACK_BROWSERS = [
  proc.env.PW_CHROMIUM_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/opt/brave.com/brave/brave',
].filter((p): p is string => !!p);

function executablePath(): string | undefined {
  if (proc.env.PW_CHROMIUM_PATH) return proc.env.PW_CHROMIUM_PATH;
  const home = proc.env.HOME ?? '';
  const bundled = existsSync(`${home}/.cache/ms-playwright`);
  if (bundled) return undefined;
  return FALLBACK_BROWSERS.find((p) => existsSync(p));
}

const PORT = Number(proc.env.E2E_PORT ?? 5199);

export default defineConfig({
  testDir: 'tests/e2e',
  // Screenshots go to test-results/screens; keep Playwright's own output apart (it is wiped per run).
  // One output dir per port, so agents running e2e at the same time do not wipe each other's files.
  outputDir: `test-results/pw-${PORT}`,
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 960, height: 540 },
        deviceScaleFactor: 1,
        launchOptions: {
          executablePath: executablePath(),
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
        },
      },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !proc.env.CI,
    timeout: 60_000,
  },
});
