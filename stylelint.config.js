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

    // Rules from AGENTS.md.
    'at-rule-disallowed-list': ['custom-media'],
    'declaration-property-value-disallowed-list': { '/^background/': [/gradient|url/] },
    'media-feature-name-value-allowed-list': { width: ['48rem', '64rem'] },
    'property-disallowed-list': [
      /^(margin|padding|border|inset)-(top|right|bottom|left)/,
      /^((min|max)-)?(width|height)$/,
      /^(top|right|bottom|left)$/,
    ],
  },
};
