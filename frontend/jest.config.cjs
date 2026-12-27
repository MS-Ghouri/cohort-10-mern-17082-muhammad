module.exports = {
  testEnvironment: 'jsdom',
  // React Router creates a Request for each navigation.
  globals: { Request, Response, AbortController, AbortSignal },
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }] },
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/src/**/*.test.tsx'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/main.tsx', '!src/test/**'],
  coverageThreshold: { global: { lines: 80, branches: 80 } },
  coverageReporters: ['text', 'lcov'],
};
