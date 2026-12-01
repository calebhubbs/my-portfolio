/*
 *   Copyright (c) 2024
 *   All rights reserved.
 */
import React, { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import HomePage from "./views/index";
import AboutPage from "./views/about";
import RebuildingBibleComPage from "./views/rebuildingBibleCom";
import SiteFooter from "./components/SiteFooter";
import "./App.css";

// React Router leaves the old scroll position in place on navigation and
// ignores #hash targets. Back/forward (POP) is left to the browser's own
// scroll restoration, except for a #hash on first load.
function ScrollOnNavigate() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    else if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [location, navigationType]);

  return null;
}

export default function App() {
  return (
    <HelmetProvider>
      <Router>
        <ScrollOnNavigate />
        <div className="max-w-[752px] mx-auto px-6 pt-8 pb-12">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/work/rebuilding-bible-com" element={<RebuildingBibleComPage />} />
          </Routes>
          <SiteFooter />
        </div>
      </Router>
      <Analytics />
      <SpeedInsights />
    </HelmetProvider>
  )
}
