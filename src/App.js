/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */
import React, { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import Locker from './Locker.jsx';
import HomePage from "./views/index";
import AboutPage from "./views/about";
import RebuildingBibleComPage from "./views/rebuildingBibleCom";
import SiteFooter from "./components/SiteFooter";
import "./App.css";
import "./locker.css";

// React Router leaves the old scroll position in place on navigation and
// ignores #hash targets. Back/forward (POP) is left to the browser's own
// scroll restoration, except for a #hash on first load.
function ScrollOnNavigate() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    // Hash changes on the locker open dialogs without scrolling the artwork.
    if (location.pathname === '/' && location.hash) return;
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    else if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [location, navigationType]);

  return null;
}

function ReadingLayout() {
  return (
    <main className="max-w-[752px] mx-auto px-6 pt-8 pb-12">
      <Outlet />
      <SiteFooter />
    </main>
  );
}

export function PortfolioRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Locker />} />
      <Route element={<ReadingLayout />}>
        <Route path="/text/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/work/rebuilding-bible-com" element={<RebuildingBibleComPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ScrollOnNavigate />
        <PortfolioRoutes />
      </Router>
      <Analytics />
      <SpeedInsights />
    </HelmetProvider>
  );
}
