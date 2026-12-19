
// Runyenjes Constituency — Supabase configuration
// Public publishable key only. Never expose service_role or secret keys.

window.RUNYENJES_CONFIG = {
  supabaseUrl: "https://uzkptduecovtfoiashyo.supabase.co",
  supabaseAnonKey: "sb_publishable_ctm0ALMNdPeeoYxv_3bT8g_FzUx57vQ",
  documentsBucket: "bursary-documents"
};

window.runyenjesSupabase = null;

if (
  window.supabase &&
  window.RUNYENJES_CONFIG.supabaseUrl.startsWith("https://") &&
  !window.RUNYENJES_CONFIG.supabaseAnonKey.startsWith("YOUR_")
) {
  window.runyenjesSupabase = window.supabase.createClient(
    window.RUNYENJES_CONFIG.supabaseUrl,
    window.RUNYENJES_CONFIG.supabaseAnonKey
  );
}
