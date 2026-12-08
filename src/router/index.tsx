import { createBrowserRouter } from "react-router-dom";
import { RootLayout } from "../layout/RootLayout";
import {
  HomePage,
  AboutPage,
  AdminPage,
  LoginPage,
  MayoristaLoginPage,
  MayoristaHomePage,
} from "../pages";
import { AuthGuard } from "../components/shared/AuthGuard";
import { MayoristaGuard } from "../components/shared/MayoristaGuard";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "sobre-nosotros", element: <AboutPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "mayorista/login", element: <MayoristaLoginPage /> },
      {
        element: <AuthGuard />,
        children: [{ path: "admin", element: <AdminPage /> }],
      },
      {
        element: <MayoristaGuard />,
        children: [{ path: "mayorista", element: <MayoristaHomePage /> }],
      },
    ],
  },
]);