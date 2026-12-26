import { Routes } from "@angular/router";
import { CollectionContext } from "./core/collection-context";
import { authGuard, guestGuard } from "./core/guards";

export const routes: Routes = [
  // Public routes — no auth required
  {
    path: "view/:token",
    loadComponent: () =>
      import("./features/public-view/public-view-page").then(
        (m) => m.PublicViewPage,
      ),
  },
  {
    path: "record/:token",
    loadComponent: () =>
      import("./features/public-view/public-record-page").then(
        (m) => m.PublicRecordPage,
      ),
  },
  {
    path: "invite/accept",
    loadComponent: () =>
      import("./features/public-view/accept-invite-page").then(
        (m) => m.AcceptInvitePage,
      ),
  },
  {
    path: "login",
    canActivate: [guestGuard],
    loadComponent: () =>
      import("./features/auth/login-page").then((m) => m.LoginPage),
  },
  {
    path: "register",
    canActivate: [guestGuard],
    loadComponent: () =>
      import("./features/auth/register-page").then((m) => m.RegisterPage),
  },
  {
    path: "forgot-password",
    canActivate: [guestGuard],
    loadComponent: () =>
      import("./features/auth/forgot-password-page").then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: "reset-password",
    loadComponent: () =>
      import("./features/auth/reset-password-page").then(
        (m) => m.ResetPasswordComponent,
      ),
  },
  {
    path: "",
    canActivate: [authGuard],
    loadComponent: () => import("./features/shell/shell").then((m) => m.Shell),
    children: [
      {
        path: "",
        pathMatch: "full",
        loadComponent: () =>
          import("./features/dashboard/dashboard-page").then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: "insights",
        loadComponent: () =>
          import("./features/dashboard/insights-page").then(
            (m) => m.InsightsPage,
          ),
      },
      {
        path: "share-target",
        loadComponent: () =>
          import("./features/share-target/share-target-page").then(
            (m) => m.ShareTargetPage,
          ),
      },
      {
        path: "collections/new",
        loadComponent: () =>
          import("./features/builder/collection-builder").then(
            (m) => m.CollectionBuilder,
          ),
      },
      {
        path: "collections/:id/edit",
        loadComponent: () =>
          import("./features/builder/collection-builder").then(
            (m) => m.CollectionBuilder,
          ),
      },
      {
        path: "collections/:id",
        providers: [CollectionContext],
        children: [
          {
            path: "",
            loadComponent: () =>
              import("./features/collection/collection-page").then(
                (m) => m.CollectionPage,
              ),
            children: [
              {
                path: "summary",
                loadComponent: () =>
                  import("./features/collection/summary-view").then(
                    (m) => m.SummaryView,
                  ),
              },
              {
                path: "records/:recordId",
                loadComponent: () =>
                  import("./features/records/record-route").then(
                    (m) => m.RecordRoute,
                  ),
              },
              {
                path: "",
                loadComponent: () =>
                  import("./features/collection/table-view").then(
                    (m) => m.TableView,
                  ),
              },
            ],
          },
          {
            path: "import",
            loadComponent: () =>
              import("./features/import/import-page").then((m) => m.ImportPage),
          },
        ],
      },
      {
        path: "settings",
        loadComponent: () =>
          import("./features/settings/settings-page").then(
            (m) => m.SettingsPage,
          ),
      },
    ],
  },
  { path: "**", redirectTo: "" },
];
