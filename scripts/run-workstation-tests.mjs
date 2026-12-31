import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const testFiles = [
  'server/schedule-site-state.test.mjs',
  'frontend/tests/schedule-day-editor.test.mjs',
  'frontend/tests/schedule-date-overrides.test.mjs',
  'frontend/tests/zelenogorsk-tv-promo.test.mjs',
  'frontend/tests/hogwarts-tv-slide.test.mjs',
  'server/schedule-day-replacement.test.mjs',
  'workstation/autostart.test.mjs',
  'workstation/device-profile.test.mjs',
  'workstation/github-updater.test.mjs',
  'workstation/migration.test.mjs',
  'workstation/manual-dolphin-sync.test.mjs',
  'workstation/schedule-auth-bootstrap.test.mjs',
  'workstation/site-sync-bootstrap.test.mjs',
  'workstation/status.test.mjs',
  'scripts/workstation-schedule-auth-secrets.test.mjs',
  'scripts/workstation-site-sync-secrets.test.mjs',
  'dolphin-agent/core/redemption-extractor.test.mjs',
  'dolphin-agent/core/camp-source-client.test.mjs',
  'dolphin-agent/core/camp-business-aggregator.test.mjs',
  'dolphin-agent/core/state-store.test.mjs',
  'dolphin-agent/core/source-api-client.test.mjs',
  'dolphin-agent/core/sync-agent.test.mjs',
  'dolphin-agent/core/server-client.test.mjs',
  'frontend/tests/official-schedule.test.mjs',
  'frontend/tests/schedule-chat-release.test.mjs',
  'frontend/tests/startup-watchdog.test.mjs',
  'server/schedule-service.test.mjs',
  'server/schedule-auth.test.mjs',
  'server/feedback-service.test.mjs',
  'server/wordpress-schedule.test.mjs',
];
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...testFiles], {
  cwd: repoRoot,
  stdio: 'inherit',
});
if (result.status !== 0) process.exit(result.status || 1);
