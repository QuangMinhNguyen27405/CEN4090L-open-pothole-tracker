import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "./navbar";
import SiteFooter from "./siteFooter";
import { APIProvider } from "@vis.gl/react-google-maps";

const AppLayout = () => {
  const location = useLocation();
  const isMapPage = location.pathname === "/map";

  // Pages with a hash scroll to their own anchor; everything else should open at the top, not where the last page was scrolled.
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  return (
    <div
      className={
        isMapPage
          ? "flex h-dvh flex-col overflow-hidden bg-background"
          : "flex min-h-dvh flex-col bg-background"
      }>
      <APIProvider
        apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
        libraries={["places"]}>
        <Navbar />
        <Outlet />
        {!isMapPage && <SiteFooter />}
      </APIProvider>
    </div>
  );
};

export default AppLayout;
