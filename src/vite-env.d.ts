// With this, a misspelled variable name is a type error.
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

// Optional, because .env.local may be missing: supabase.ts checks both.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
