import type { RouteObject } from "react-router";

import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/Layout";
import { ActivitiesPage } from "./pages/ActivitiesPage";
import { ActivityDetailPage } from "./pages/ActivityDetailPage";
import { AvailabilityPage } from "./pages/AvailabilityPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DevSignInPage } from "./pages/DevSignInPage";
import { GarminPage } from "./pages/GarminPage";
import { LandingPage } from "./pages/LandingPage";
import { ManualActivityPage } from "./pages/ManualActivityPage";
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
          { path: "activities", element: <ActivitiesPage /> },
          { path: "activities/new", element: <ManualActivityPage /> },
          { path: "activities/:activityId", element: <ActivityDetailPage /> },
          { path: "garmin", element: <GarminPage /> },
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
