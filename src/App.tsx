import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect } from "react";
import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { useStore } from "./store/store";
import { applyTheme } from "./theme/themes";
import { AccountSheet } from "./ui/AccountSheet";
import { Toaster } from "./ui/kit";
import { Onboarding } from "./ui/Onboarding";
import { GlobalRestTimer } from "./ui/RestTimer";
import { SaveProgressPrompt } from "./ui/SaveProgressPrompt";
import { isCloudConfigured } from "./lib/supabase";
import { HomePage } from "./pages/HomePage";
import { TodayPage } from "./pages/TodayPage";
import { LibraryPage } from "./pages/LibraryPage";
import { SessionPage } from "./pages/SessionPage";
import { ExercisePage } from "./pages/ExercisePage";
import { SummaryPage } from "./pages/SummaryPage";
import { CalendarPage } from "./pages/CalendarPage";
import { SettingsPage } from "./pages/SettingsPage";
import { WorkoutPreviewPage } from "./pages/WorkoutPreviewPage";
import { DevGallery } from "./dev/DevGallery";

function ThemeSync() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => applyTheme(theme), [theme]);
  return null;
}

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

function FirstRun() {
  const onboarded = useStore((s) => s.onboarded);
  return <AnimatePresence>{!onboarded && <Onboarding key="onb" />}</AnimatePresence>;
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.main
        key={location.pathname}
        className="route"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/today" element={<TodayPage />} />
          <Route path="/workouts" element={<LibraryPage />} />
          <Route path="/workouts/:templateId" element={<WorkoutPreviewPage />} />
          <Route path="/session" element={<SessionPage />} />
          <Route path="/session/:key" element={<ExercisePage />} />
          <Route path="/exercise/:id" element={<ExercisePage />} />
          <Route path="/summary/:logId" element={<SummaryPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/dev/gallery" element={<DevGallery />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <ThemeSync />
        <ScrollReset />
        <div className="app">
          <div className="app-bg" />
          <AnimatedRoutes />
          <FirstRun />
          {isCloudConfigured && (
            <>
              <SaveProgressPrompt />
              <AccountSheet />
            </>
          )}
          <GlobalRestTimer />
          <Toaster />
        </div>
      </HashRouter>
    </MotionConfig>
  );
}
