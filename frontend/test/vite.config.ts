import { defineConfig, mergeConfig } from "vite";
import { fileURLToPath } from "node:url";
import base from "../vite.config";

// Only this test server substitutes the external Maps SDK; production uses Google Maps.
export default mergeConfig({ ...base, server: { proxy: {} } }, defineConfig({
  envFile: false,
  resolve: { alias: { "@vis.gl/react-google-maps": fileURLToPath(new URL("./maps-fixture.tsx", import.meta.url)) } },
  define: {
    "import.meta.env.VITE_GOOGLE_MAPS_API_KEY": JSON.stringify("browser-test"),
    "import.meta.env.VITE_GOOGLE_MAPS_ID": JSON.stringify("browser-test"),
    "import.meta.env.VITE_API_URL": JSON.stringify(""),
  },
}));
