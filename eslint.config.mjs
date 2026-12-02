import { readdirSync } from 'node:fs';

import js from '@eslint/js';
import prettierConfig from 'eslint-config-prettier';
import importPlugin from 'eslint-plugin-import';
import jsxA11yPlugin from 'eslint-plugin-jsx-a11y';
import prettierPlugin from 'eslint-plugin-prettier';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sonarjsPlugin from 'eslint-plugin-sonarjs';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Globals of the PocketBase JSVM, from the generated `pocketbase/pb_data/types.d.ts` (0.40.6).
// Refresh after a PocketBase upgrade.
const POCKETBASE_GLOBALS = Object.fromEntries(
   `
      onBackupCreate onBackupRestore onBatchRequest onBootstrap onBootstrapClear
      onCollectionAfterCreateError onCollectionAfterCreateSuccess onCollectionAfterDeleteError
      onCollectionAfterDeleteSuccess onCollectionAfterUpdateError
      onCollectionAfterUpdateSuccess onCollectionCreate onCollectionCreateExecute
      onCollectionCreateRequest onCollectionDelete onCollectionDeleteExecute
      onCollectionDeleteRequest onCollectionUpdate onCollectionUpdateExecute
      onCollectionUpdateRequest onCollectionValidate onCollectionViewRequest
      onCollectionsImportRequest onCollectionsListRequest onFileDownloadRequest
      onFileTokenRequest onMailerRecordAuthAlertSend onMailerRecordEmailChangeSend
      onMailerRecordOTPSend onMailerRecordPasswordResetSend onMailerRecordVerificationSend
      onMailerSend onModelAfterCreateError onModelAfterCreateSuccess onModelAfterDeleteError
      onModelAfterDeleteSuccess onModelAfterUpdateError onModelAfterUpdateSuccess
      onModelCreate onModelCreateExecute onModelDelete onModelDeleteExecute onModelUpdate
      onModelUpdateExecute onModelValidate onRealtimeConnectRequest onRealtimeMessageSend
      onRealtimeSubscribeRequest onRecordAfterCreateError onRecordAfterCreateSuccess
      onRecordAfterDeleteError onRecordAfterDeleteSuccess onRecordAfterUpdateError
      onRecordAfterUpdateSuccess onRecordAuthRefreshRequest onRecordAuthRequest
      onRecordAuthWithOAuth onRecordAuthWithOTPRequest onRecordAuthWithPasswordRequest
      onRecordConfirmEmailChangeRequest onRecordConfirmPasswordResetRequest
      onRecordConfirmVerificationRequest onRecordCreate onRecordCreateExecute
      onRecordCreateRequest onRecordDelete onRecordDeleteExecute onRecordDeleteRequest
      onRecordEnrich onRecordRequestEmailChangeRequest onRecordRequestOTPRequest
      onRecordRequestPasswordResetRequest onRecordRequestVerificationRequest onRecordUpdate
      onRecordUpdateExecute onRecordUpdateRequest onRecordValidate onRecordViewRequest
      onRecordsListRequest onSettingsListRequest onSettingsReload onSettingsUpdateRequest
      onTerminate
      $app $template ApiError AppleClientSecretCreateForm AutodateField BadRequestError
      BoolField Collection Command Context Cookie DateField DateTime DynamicModel EditorField
      EmailField Field FieldsList FileField ForbiddenError GeoPointField InternalServerError
      JSONField MailerMessage Middleware NotFoundError NumberField PasswordField Record
      RecordUpsertForm RelationField RequestInfo SelectField SubscriptionMessage
      TestEmailSendForm TestS3FilesystemForm TextField Timezone TooManyRequestsError URLField
      UnauthorizedError ValidationError __hooks arrayOf cronAdd cronRemove migrate nullArray
      nullBool nullFloat nullInt nullObject nullString readerToString routerAdd routerUse
      sleep toBytes toString unmarshal
      $apis $dbx $filepath $filesystem $http $mails $os $security
      require module console
   `
      .trim()
      .split(/\s+/)
      .map((name) => [name, 'readonly']),
);

const TS_FILES = ['**/*.ts', '**/*.tsx', '**/*.mts'];
const APPS = ['apps/admin', 'apps/pre-order'];
const PREACT_PROJECTS = [...APPS, 'packages/shared'];

export default defineConfig([
   {
      ignores: [
         '**/node_modules/**',
         '**/dist/**',
         '**/coverage/**',
         'pocketbase/pb_data*/**',
         // Build output of the apps.
         'pocketbase/pb_public/**',
         // The bakery's own site is not ours to lint.
         'web/**',
      ],
   },

   {
      files: TS_FILES,
      extends: [js.configs.recommended, tseslint.configs.recommended],
   },

   {
      files: TS_FILES,
      languageOptions: {
         parser: tseslint.parser,
         parserOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
         },
      },
      plugins: {
         '@typescript-eslint': tseslint.plugin,
         import: importPlugin,
         'simple-import-sort': simpleImportSort,
         prettier: prettierPlugin,
      },
      rules: {
         'prettier/prettier': 'error',

         '@typescript-eslint/no-unused-vars': [
            'error',
            { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
         ],
         '@typescript-eslint/no-explicit-any': 'error',
         '@typescript-eslint/consistent-type-imports': [
            'error',
            {
               prefer: 'type-imports',
               fixStyle: 'separate-type-imports',
               disallowTypeAnnotations: false,
            },
         ],
         '@typescript-eslint/no-non-null-assertion': 'error',

         'simple-import-sort/imports': 'error',
         'simple-import-sort/exports': 'error',
         'import/first': 'error',
         'import/newline-after-import': 'error',
         'import/no-duplicates': 'error',
         'import/no-default-export': 'error',

         'no-console': ['error', { allow: ['warn', 'error'] }],
         'no-debugger': 'error',
         'prefer-const': 'error',
         'no-var': 'error',
      },
   },

   // Files whose tool loads their default export.
   {
      files: ['**/*.config.{ts,mts,mjs}'],
      rules: {
         'import/no-default-export': 'off',
      },
   },

   {
      files: PREACT_PROJECTS.map((project) => `${project}/**/*.{ts,tsx}`),
      extends: [reactHooksPlugin.configs.flat.recommended, jsxA11yPlugin.flatConfigs.recommended],
      plugins: {
         react: reactPlugin,
         sonarjs: sonarjsPlugin,
      },
      settings: {
         // React is not installed, so `detect` would fail; Preact implements the React 18 API.
         react: { version: '18.3' },
      },
      rules: {
         'react/react-in-jsx-scope': 'off',
         'react/prop-types': 'off',
         'react/jsx-no-target-blank': 'error',
         'react/jsx-key': 'error',
         // Preact uses the DOM attribute `class`; `closedby` is a <dialog> attribute the plugin
         // does not know yet.
         'react/no-unknown-property': ['error', { ignore: ['class', 'closedby'] }],
         'react/self-closing-comp': 'error',

         // The preset reports missing dependencies as a warning only.
         'react-hooks/exhaustive-deps': 'error',

         'sonarjs/cognitive-complexity': 'error',
      },
   },

   // The form opens in a modal <dialog>, where `autofocus` marks the field to focus on opening.
   {
      files: ['apps/pre-order/src/features/checkout/components/CheckoutForm.tsx'],
      rules: {
         'jsx-a11y/no-autofocus': 'off',
      },
   },

   // `import/no-cycle` silently skips imports it cannot resolve, so it needs the TypeScript
   // resolver (`.ts`, the `@/` alias) and the `.ts` parser settings, or it checks nothing.
   ...PREACT_PROJECTS.map((project) => ({
      files: [`${project}/**/*.{ts,tsx}`],
      settings: {
         'import/extensions': ['.ts', '.tsx'],
         'import/parsers': { '@typescript-eslint/parser': ['.ts', '.tsx'] },
         'import/resolver': {
            typescript: { project: [`${import.meta.dirname}/${project}/tsconfig.json`] },
         },
      },
      rules: {
         'import/no-cycle': 'error',
      },
   })),

   // Layering: shared code → features → routes and the app shell. A feature imports neither
   // another feature nor the app.
   ...APPS.map((app) => {
      const src = `${app}/src`;
      const features = readdirSync(`${import.meta.dirname}/${src}/features`);
      const appLayer = [`${src}/routes`, `${src}/App.tsx`, `${src}/startPreOrder.tsx`];
      return {
         files: [`${src}/**/*.{ts,tsx}`],
         rules: {
            'import/no-restricted-paths': [
               'error',
               {
                  zones: [
                     ...features.map((feature) => ({
                        target: `${src}/features/${feature}`,
                        from: `${src}/features`,
                        except: [`./${feature}`],
                     })),
                     { target: `${src}/features`, from: appLayer },
                     {
                        target: ['api', 'components', 'constants', 'hooks', 'store', 'utils'].map(
                           (folder) => `${src}/${folder}`,
                        ),
                        from: [`${src}/features`, ...appLayer],
                     },
                  ],
               },
            ],
         },
      };
   }),

   {
      files: ['*.mjs'],
      extends: [js.configs.recommended],
      languageOptions: {
         ecmaVersion: 'latest',
         sourceType: 'module',
      },
      plugins: { prettier: prettierPlugin },
      rules: {
         'prettier/prettier': 'error',
      },
   },

   // Server code run by PocketBase's JSVM (goja): CommonJS with the runtime's globals.
   {
      files: ['pocketbase/pb_hooks/**/*.js', 'pocketbase/pb_migrations/**/*.js'],
      extends: [js.configs.recommended],
      languageOptions: {
         ecmaVersion: 'latest',
         sourceType: 'commonjs',
         globals: POCKETBASE_GLOBALS,
      },
      plugins: { prettier: prettierPlugin },
      rules: {
         'prettier/prettier': 'error',
      },
   },

   // Must be last.
   prettierConfig,
]);
