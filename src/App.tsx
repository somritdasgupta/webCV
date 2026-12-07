import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SiteLayout } from "@/components/SiteLayout";
import Home from "./pages/Home";
import Connect from "./pages/Connect";
import { CvRedirect } from "@/components/CvRedirect";

// Route-level code splitting — keeps the initial JS bundle small so the
// homepage paints fast (massive LCP win on mobile/slow networks).
const NotesIndex = lazy(() => import("./pages/NotesIndex"));
const NotePage = lazy(() => import("./pages/NotePage"));
const Activity = lazy(() => import("./pages/Activity"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminEditor = lazy(() => import("./pages/admin/AdminEditor"));
const AuthSignIn = lazy(() => import("./pages/AuthSignIn"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

const queryClient = new QueryClient();

const LegacyBlogRedirect = () => {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={slug ? `/notes/${slug}` : "/notes"} replace />;
};


const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <SiteLayout>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/notes" element={<NotesIndex />} />
              <Route path="/notes/:slug" element={<NotePage />} />
              <Route path="/blog" element={<Navigate to="/notes" replace />} />
              <Route path="/blog/:slug" element={<LegacyBlogRedirect />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/cv" element={<CvRedirect />} />
              <Route path="/admin" element={<AdminLogin />} />
              <Route path="/admin/editor" element={<AdminEditor />} />
              <Route path="/mcp" element={<Connect />} />
              <Route path="/connect" element={<Connect />} />
              <Route path="/auth" element={<AuthSignIn />} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </SiteLayout>
      </BrowserRouter>
      <SpeedInsights />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
