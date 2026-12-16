/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard'],
  plugins: ['stylelint-order'],
  rules: {
    // Keep blank lines to group related custom properties.
    'custom-property-empty-line-before': null,
    'import-notation': 'string',
    // Font family names inside custom properties keep their real casing.
    'value-keyword-case': ['lower', { ignoreProperties: [/^--font/] }],
    'order/properties-alphabetical-order': true,
  },
};
