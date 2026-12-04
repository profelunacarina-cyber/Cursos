import base from './jest.config.js';

export default {
  ...base,
  testMatch: ['<rootDir>/backend/**/*.repo.int.test.js'],
  testPathIgnorePatterns: ['/node_modules/']
};
