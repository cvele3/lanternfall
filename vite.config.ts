import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the app from /<repo>/; set at M9 via VITE_BASE in the deploy workflow.
  base: process.env.VITE_BASE ?? '/',
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    passWithNoTests: true, // M0 only: remove once M1 adds engine tests
  },
})
