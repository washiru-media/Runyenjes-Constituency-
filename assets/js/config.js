// Set these public project values after creating your Supabase project.
// The anon/publishable key is safe for browser use ONLY when RLS is correctly enabled.
// NEVER put a service_role or secret key in this file.
window.RUNYENJES_CONFIG = {
  supabaseUrl: "YOUR_SUPABASE_PROJECT_URL",
  supabaseAnonKey: "YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY",
  documentsBucket: "bursary-documents"
};
window.runyenjesSupabase = null;
if (window.supabase && window.RUNYENJES_CONFIG.supabaseUrl.startsWith("https://") &&
    !window.RUNYENJES_CONFIG.supabaseAnonKey.startsWith("YOUR_")) {
  window.runyenjesSupabase = window.supabase.createClient(
    window.RUNYENJES_CONFIG.supabaseUrl,
    window.RUNYENJES_CONFIG.supabaseAnonKey
  );
}