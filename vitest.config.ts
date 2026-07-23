import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    reporters: ['./tests/pretty-reporter.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      // Only prompts.test.ts holds code-under-test (the template renderer);
      // pretty-reporter.ts is tooling that runs in the orchestrator process,
      // outside the instrumented test-worker, so v8 always reports it as 0%.
      include: ['tests/prompts.test.ts'],
    },
  },
});
