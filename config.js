/* Junto Review · configuración del backend (Supabase).
   Mientras estos dos valores estén vacíos, el sitio funciona como maqueta: notas de data/notes.json y envíos por FormSubmit.
   Pasos en supabase/README.md. La clave "anon" es pública por diseño: la seguridad la dan las reglas del esquema (RLS), no esconderla. */
window.JR_CONFIG={
 supabaseUrl:"",   /* [SUPABASE_URL]  ej. https://abcdxyz.supabase.co */
 supabaseKey:""    /* [SUPABASE_ANON_KEY]  la clave "anon public" */
};
