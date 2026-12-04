export default {
  clearMocks: true,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/backend/test/setup-env.js'],
  testMatch: ['<rootDir>/backend/**/*.test.js'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '\\.repo\\.int\\.test\\.js$',
    '<rootDir>/backend/scripts/check-test-dependency\\.test\\.js$'
  ],
  collectCoverageFrom: ['backend/src/**/*.js', '!**/*.test.js'],
  coverageThreshold: {
    global: { lines: 35 }
  }
};
