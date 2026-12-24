import { useEffect, useRef, useState } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router';
import type { Session } from '@supabase/supabase-js';
import * as api from '@/lib/api';
import { bootstrap, resetStores } from '@/lib/stores';
import Library from '@/pages/Library';
import Login from '@/pages/Login';
import Journal from '@/pages/journal/Journal';
import Overview from '@/pages/overview/Overview';
import Planner from '@/pages/planner/Planner';
import Goals from '@/pages/goals/Goals';
import Recipes from '@/pages/recipes/Recipes';
import Launch from '@/components/Launch';

/** Signs in (Supabase mode), loads the data once, then shows the screens. */
function Gate() {
  const [session, setSession] = useState<Session | null | undefined>(api.isLocalMode ? null : undefined);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (api.isLocalMode) return;
    const apply = (s: Session | null) => {
      if (userId.current && userId.current !== s?.user.id) {
        // Signed out or switched user: drop the previous user's data.
        resetStores();
        setReady(false);
      }
      userId.current = s?.user.id;
      setSession(s);
    };
    void api.getSession().then(apply);
    return api.onAuthChange(apply);
  }, []);

  const signedIn = api.isLocalMode || !!session;
  useEffect(() => {
    if (!signedIn || ready) return;
    setError(null);
    // the demo writes its sample notebooks first, the first time it opens in this browser
    // (isDemo spelled out, so the real build leaves the sample code out altogether)
    (import.meta.env.VITE_DEMO === '1' ? import('@/demo/seed').then((m) => m.seedOnce()) : Promise.resolve())
      .then(() => bootstrap())
      .then(() => setReady(true))
      .catch((e: Error) => setError(e.message));
  }, [signedIn, ready]);

  // the launch screen covers the start: finding the session, then loading the notebooks
  const loading = session === undefined || (signedIn && !ready && !error);
  let screen;
  if (session === undefined) screen = <div className="h-full" />;
  else if (!signedIn) screen = <Login />;
  else if (error)
    screen = (
      <div className="center-msg">
        <p>Couldn't load your notebooks: {error}</p>
        <button className="pill" type="button" onClick={() => setReady(false)}>
          Try again
        </button>
      </div>
    );
  else if (!ready) screen = <div className="h-full" />;
  else screen = <Outlet />;
  return (
    <>
      {screen}
      <Launch loading={loading} />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <Gate />,
    children: [
      { path: '/', element: <Library /> },
      { path: '/journal', element: <Journal /> },
      { path: '/overview/:range', element: <Overview /> },
      { path: '/todo/:horizon?', element: <Planner /> },
      { path: '/goals/:id?', element: <Goals /> },
      { path: '/recipes/:id?', element: <Recipes /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export default function App() {
  return (
    <>
      {/* keeps iOS 26 from blurring the top of the home-screen app (see .top-edge in index.css) */}
      <div className="top-edge" aria-hidden="true" />
      <RouterProvider router={router} />
    </>
  );
}
