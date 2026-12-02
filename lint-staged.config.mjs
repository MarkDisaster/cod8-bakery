// `--no-warn-ignored`: staged files outside the linted scope would otherwise fail `--max-warnings 0`.
const quote = (files) => files.map((file) => `"${file}"`).join(' ');

const formatAndLint = (files) => [
   `prettier --write ${quote(files)}`,
   `eslint --fix --max-warnings 0 --no-warn-ignored ${quote(files)}`,
];

const config = {
   '*.{ts,tsx,mts,js,mjs}': formatAndLint,
   '*.{json,md,yml,yaml,css,html}': 'prettier --write --ignore-unknown',
};

export default config;
