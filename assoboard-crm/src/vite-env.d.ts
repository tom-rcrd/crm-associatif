interface ImportMetaEnv {
  readonly VITE_BLINK_PROJECT_ID: string
  readonly VITE_BLINK_PUBLISHABLE_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** The app's version, from package.json (see vite.config.ts). */
declare const __APP_VERSION__: string