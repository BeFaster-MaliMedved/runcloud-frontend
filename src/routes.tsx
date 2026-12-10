import type { RouteObject } from "react-router";

import { ProtectedRoute } from "./auth/ProtectedRoute";
import { Layout } from "./components/Layout";
import { ActivitiesPage } from "./pages/ActivitiesPage";
import { ActivityDetailPage } from "./pages/ActivityDetailPage";
import { AvailabilityPage } from "./pages/AvailabilityPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DevSignInPage } from "./pages/DevSignInPage";
import { DraftPage } from "./pages/DraftPage";
import { GarminPage } from "./pages/GarminPage";
import { LandingPage } from "./pages/LandingPage";
import { ManualActivityPage } from "./pages/ManualActivityPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { PlanHistoryPage } from "./pages/PlanHistoryPage";
import { RaceGoalPage } from "./pages/RaceGoalPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TrainingPlanPage } from "./pages/TrainingPlanPage";
import { UpcomingPage } from "./pages/UpcomingPage";
import { WorkoutPage } from "./pages/WorkoutPage";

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
          { path: "plan", element: <TrainingPlanPage /> },
          { path: "plan/race", element: <RaceGoalPage /> },
          { path: "plan/drafts/:draftId", element: <DraftPage /> },
          { path: "plan/:planId/workouts/:workoutId", element: <WorkoutPage /> },
          { path: "plan/:planId/history", element: <PlanHistoryPage /> },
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
