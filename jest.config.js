const expo = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.[tj]s?(x)'],
  moduleNameMapper: { '^mimetext/browser$': '<rootDir>/node_modules/mimetext/dist/mimetext.browser.es.js' },
  transformIgnorePatterns: expo.transformIgnorePatterns.map((pattern, index) => (
    index === 0
      ? pattern.replace('standard-navigation', 'standard-navigation|@babel/runtime-corejs3|htmlparser2|domhandler|domelementtype|domutils|dom-serializer|entities|mimetext')
      : pattern
  )),
};
