/**
 * @file Root React Application & Wouter Router
 * @description Defines client-side routes using Wouter (`<Switch>`, `<Route>`),
 * bootstraps user authentication session via `GET /api/auth/me`, and redirects
 * unauthenticated visitors on protected routes to `/login`.
 * @module App
 */

import { useEffect } from 'react';
import { useAtom } from 'jotai';
import { Switch, Route, useLocation } from 'wouter';
import { currentUserAtom, authLoadingAtom } from './atoms/cryptoAlertsAtoms.js';
import { fetchCurrentUser } from './api/cryptoAlertsApi.js';
import useRealtimeStream from './hooks/useRealtimeStream.js';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ReportPrintPage from './pages/ReportPrintPage.jsx';
import ApiDocsPage from './pages/ApiDocsPage.jsx';
import BacktestPage from './pages/BacktestPage.jsx';
import StrategyPage from './pages/StrategyPage.jsx';

export default function App() {
  const [currentUser, setCurrentUser] = useAtom(currentUserAtom);
  const [authLoading, setAuthLoading] = useAtom(authLoadingAtom);
  const [location, setLocation] = useLocation();

  // Keep Real-Time SSE stream active globally across all authenticated pages
  useRealtimeStream({
    enabled: Boolean(currentUser),
  });

  useEffect(() => {
    let isCancelled = false;

    async function verifySession() {
      setAuthLoading(true);
      try {
        const res = await fetchCurrentUser();
        if (!isCancelled && res?.user) {
          setCurrentUser(res.user);
        }
      } catch {
        if (!isCancelled) {
          setCurrentUser(null);
        }
      } finally {
        if (!isCancelled) {
          setAuthLoading(false);
        }
      }
    }

    verifySession();
    return () => {
      isCancelled = true;
    };
  }, [setCurrentUser, setAuthLoading]);

  // Redirect unauthenticated users from protected workspace routes to /login
  useEffect(() => {
    const publicPaths = ['/login', '/register', '/api-docs'];
    const isPrintRoute = location.startsWith('/reports/');
    if (!authLoading && !currentUser && !publicPaths.includes(location) && !isPrintRoute) {
      setLocation('/login');
    }
  }, [authLoading, currentUser, location, setLocation]);

  return (
    <div className="min-vh-100 d-flex flex-column">
      <Switch>
        <Route path="/login" component={LoginPage} />
        <Route path="/register" component={RegisterPage} />
        <Route path="/profile" component={ProfilePage} />
        <Route path="/reports/:id/print" component={ReportPrintPage} />
        <Route path="/api-docs" component={ApiDocsPage} />
        <Route path="/backtest" component={BacktestPage} />
        <Route path="/strategy" component={StrategyPage} />
        <Route path="/strategy/:id" component={StrategyPage} />
        <Route path="/" component={DashboardPage} />
        <Route>
          <div className="container py-5 text-center">
            <h2 className="fw-bold">404 — Page Not Found</h2>
            <p className="text-secondary">
              The requested CryptoAlert SG page could not be found.
            </p>
            <a href="/" className="btn btn-primary btn-sm">
              Return to Dashboard
            </a>
          </div>
        </Route>
      </Switch>
    </div>
  );
}
