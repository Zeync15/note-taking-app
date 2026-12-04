/** The demo build (VITE_DEMO=1): no sign-in, sample notebooks, everything kept in this
 *  browser. It never talks to Supabase, even if the Supabase settings are present. */
export const isDemo = import.meta.env.VITE_DEMO === '1';
