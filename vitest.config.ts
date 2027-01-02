import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{js,ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['api/**/*.js', 'src/pages/AppWorkspace.tsx', 'public/*-workspace.js'],
      reporter: ['text', 'text-summary', 'json-summary'],
    },
  },
});
