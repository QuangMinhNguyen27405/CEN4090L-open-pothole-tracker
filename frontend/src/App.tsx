import "@/App.css";
import { lazy, Suspense, useEffect } from "react";
import { Outlet, Route, BrowserRouter as Routers, Routes } from "react-router-dom";
import { ThemeProvider } from "@/context/theme";
import { AuthProvider } from "@/context/auth";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AppLayout from "@/components/ui/appLayout";

const HomePage = lazy(() => import("@/components/pages/home/homePage"));
const LoginPage = lazy(() => import("@/components/pages/auth/loginPage"));
const SignupPage = lazy(() => import("@/components/pages/auth/signupPage"));
const ProfilePage = lazy(() => import("@/components/pages/profile/profilePage"));
const loadMapPage = () => import("@/components/pages/map/mapPage");
const MapPage = lazy(loadMapPage);
const AdminPage = lazy(() => import("@/components/pages/admin/adminPage"));
const PrivacyPage = lazy(() => import("@/components/pages/legal/privacyPage"));
const TermsPage = lazy(() => import("@/components/pages/legal/termsPage"));

const queryClient = new QueryClient();

// The map is the main screen, so fetch its code in the background once the first page is up; opening it later then skips the loading fallback.
const MAP_PRELOAD_DELAY_MS = 1500;

export const App = () => {
  useEffect(() => {
    const timer = setTimeout(() => void loadMapPage(), MAP_PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <ThemeProvider defaultTheme="dark" storageKey="ui-theme">
      <QueryClientProvider client={queryClient}>
        <Routers>
          <AuthProvider>
            <Routes>
              <Route element={<AppLayout />}>
                <Route element={<Suspense fallback={<main role="status" className="p-4 pt-20">Loading...</main>}><Outlet /></Suspense>}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                </Route>
              </Route>
            </Routes>
          </AuthProvider>
        </Routers>
      </QueryClientProvider>
    </ThemeProvider>
  );
};

export default App;
