import { Outlet, useLocation } from "react-router-dom";
import { Navbar } from "./navbar";
import { APIProvider } from "@vis.gl/react-google-maps";

const AppLayout = () => {
  const location = useLocation();
  const isMapPage = location.pathname === "/map";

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
      </APIProvider>
    </div>
  );
};

export default AppLayout;
