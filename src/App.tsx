import { Routes, Route } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { LangProvider } from "@/lib/i18n";
import Layout from "@/components/Layout";
import WorkplanPage from "@/pages/WorkplanPage";
import MeetingsPage from "@/pages/MeetingsPage";
import MeetingDetailPage from "@/pages/MeetingDetailPage";
import SurveysPage from "@/pages/SurveysPage";
import SurveyDetailPage from "@/pages/SurveyDetailPage";
import ImportPage from "@/pages/ImportPage";
import SharePage from "@/pages/SharePage";
import OneDriveCallbackPage from "@/pages/OneDriveCallbackPage";

export default function App() {
  return (
    <LangProvider>
      <Routes>
        <Route path="/share/:token" element={<SharePage />} />
        <Route path="/onedrive-callback" element={<OneDriveCallbackPage />} />
        <Route element={<Layout />}>
          <Route path="/" element={<WorkplanPage />} />
          <Route path="/meetings" element={<MeetingsPage />} />
          <Route path="/meetings/:id" element={<MeetingDetailPage />} />
          <Route path="/surveys" element={<SurveysPage />} />
          <Route path="/surveys/:id" element={<SurveyDetailPage />} />
          <Route path="/import" element={<ImportPage />} />
        </Route>
      </Routes>
      <Toaster richColors position="top-center" />
    </LangProvider>
  );
}
