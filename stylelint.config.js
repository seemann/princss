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

    // Rules from AGENTS.md, which explains them.
    // No browser knows it, and the build doesn't translate it.
    'at-rule-disallowed-list': ['custom-media'],
    // Every query uses the same two breakpoints.
    'media-feature-name-value-allowed-list': { width: ['48rem', '64rem'] },
    // Shadows have a name for their purpose.
    'declaration-property-value-disallowed-list': { 'box-shadow': [/--color-shadow/] },
    // Logical properties also fit right-to-left pages.
    'property-disallowed-list': [
      /^(margin|padding|border|inset)-(top|right|bottom|left)/,
      /^((min|max)-)?(width|height)$/,
      /^(top|right|bottom|left)$/,
    ],
  },
};
