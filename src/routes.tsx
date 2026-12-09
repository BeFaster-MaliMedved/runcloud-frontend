import type { RouteObject } from "react-router";

import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/Layout";
import { AvailabilityPage } from "./pages/AvailabilityPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DevSignInPage } from "./pages/DevSignInPage";
import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { SettingsPage } from "./pages/SettingsPage";
import { UpcomingPage } from "./pages/UpcomingPage";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: "dev-sign-in", element: <DevSignInPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "dashboard", element: <DashboardPage /> },
          { path: "onboarding", element: <OnboardingPage /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "availability", element: <AvailabilityPage /> },
          {
            path: "plan",
            element: (
              <UpcomingPage
                title="Training Plan"
                description="A personalised plan built from your goals, preferences and availability."
              />
            ),
          },
          {
            path: "activities",
            element: (
              <UpcomingPage title="Activities" description="Your runs, synced from Garmin Connect." />
            ),
          },
          {
            path: "progress",
            element: (
              <UpcomingPage title="Progress" description="Weekly volume, pace trends and plan adherence." />
            ),
          },
          {
            path: "coach",
            element: (
              <UpcomingPage
                title="AI Coach"
                description="Ask questions about your training and get plan adjustments."
              />
            ),
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
