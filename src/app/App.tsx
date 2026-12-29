import { Navigate, Route, Routes, useLocation } from "react-router";
import AuthProvider from "../features/auth/context/AuthProvider.tsx";
import AuthGuard from "../features/auth/guards/AuthGuard.tsx";
import GuestGuard from "../features/auth/guards/GuestGuard.tsx";
import LoginPage from "../features/auth/pages/LoginPage.tsx";
import RegisterPage from "../features/auth/pages/RegisterPage.tsx";
import ConstellationPage from "../features/constellation/pages/ConstellationPage.tsx";
import CreateLorePage from "../features/lore/pages/CreateLorePage.tsx";
import EditLorePage from "../features/lore/pages/EditLorePage.tsx";
import LoreCatalogPage from "../features/lore/pages/LoreCatalogPage.tsx";
import LoreDetailsPage from "../features/lore/pages/LoreDetailsPage.tsx";
import EditProfilePage from "../features/profile/pages/EditProfilePage.tsx";
import ProfileCollectionPage from "../features/profile/pages/ProfileCollectionPage.tsx";
import ProfilePage from "../features/profile/pages/ProfilePage.tsx";
import ProjectWorkspaceLayout from "../features/projects/components/ProjectWorkspaceLayout.tsx";
import MyProjectsPage from "../features/projects/pages/MyProjectsPage.tsx";
import ProjectDetailsPage from "../features/projects/pages/ProjectDetailsPage.tsx";
import ErrorBoundary from "../shared/components/ErrorBoundary.tsx";
import ScrollToTop from "../shared/components/ScrollToTop.tsx";
import MainLayout from "./layout/MainLayout.tsx";
import HomePage from "./pages/HomePage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";

export default function App() {
  const { key } = useLocation();

  // The last resort, for a crash in the header or footer: MainLayout has its own for the pages
  return (
    <ErrorBoundary resetKey={key}>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="lore" element={<LoreCatalogPage />} />
            {/* One shared layout, so the project sidebar stays mounted between these pages */}
            <Route element={<ProjectWorkspaceLayout />}>
              <Route path="lore/:entryId" element={<LoreDetailsPage />} />
              <Route path="projects/:projectId" element={<ProjectDetailsPage />} />
              <Route path="projects/:projectId/edit" element={<ProjectDetailsPage isEditing />} />
            </Route>
            <Route path="profile/:userId" element={<ProfilePage />} />
            <Route path="profile/:userId/:collection" element={<ProfileCollectionPage />} />

            <Route element={<AuthGuard />}>
              <Route path="lore/create" element={<CreateLorePage />} />
              <Route path="lore/:entryId/edit" element={<EditLorePage />} />
              <Route path="projects" element={<MyProjectsPage />} />
              {/* Only shows the button: a page that created a project would do it on every refresh */}
              <Route
                path="projects/create"
                element={<Navigate to="/projects" replace state={{ shouldFocusNew: true }} />}
              />
              <Route path="constellation" element={<ConstellationPage />} />
              <Route path="profile/edit" element={<EditProfilePage />} />
            </Route>

            <Route element={<GuestGuard />}>
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </ErrorBoundary>
  );
}
