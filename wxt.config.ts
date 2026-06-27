import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: '__MSG_extensionName__',
    description: '__MSG_extensionDescription__',
    default_locale: 'en',
    permissions: [],
    host_permissions: ['https://github.com/*', 'https://api.github.com/*'],
    action: {
      default_title: '__MSG_extensionName__',
    },
  },
});
