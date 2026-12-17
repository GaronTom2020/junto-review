/* Junto Review · configuración del backend (Supabase).
   Mientras estos dos valores estén vacíos, el sitio funciona como maqueta: notas de data/notes.json y envíos por FormSubmit.
   Pasos en supabase/README.md. La clave "anon" es pública por diseño: la seguridad la dan las reglas del esquema (RLS), no esconderla. */
window.JR_CONFIG={
 supabaseUrl:"https://umkdtssfncejvphmlwoa.supabase.co/rest/v1/",   /* [SUPABASE_URL]  ej. https://abcdxyz.supabase.co */
 supabaseKey:"sb_publishable_OYq8XYsEt_Rk6aICxMzSDA_Grfh2F5A"    /* [SUPABASE_ANON_KEY]  la clave "anon public" */
};
