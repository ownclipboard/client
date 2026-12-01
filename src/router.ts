import { createRouter, createWebHistory, RouteRecordRaw } from "vue-router";
import Index from "./views/Index.vue";
import AuthLayout from "./views/AuthLayout.vue";
import { activeToken } from "./accounts";

/**
 * Settings used to be a single page holding its section in "?tab=", so an old
 * link is sent on to the page that section became.
 */
const SETTINGS_TABS: Record<string, string> = {
  appearance: "settings.appearance",
  storage: "settings.storage",
  account: "settings.account",
  sessions: "settings.sessions"
};

const routes: Array<RouteRecordRaw> = [
  { path: "/", name: "index", component: Index, meta: { title: "Sign in" } },
  // The sign-in form again, for a browser that is already holding an account.
  // Signing in there adds to the list rather than replacing what is in it.
  { path: "/add-account", name: "add-account", component: Index, meta: { title: "Add account" } },
  { path: "/signup", name: "signup", component: () => import("./views/Signup.vue"), meta: { title: "Create account" } },
  {
    path: "/forgot-password",
    name: "forgot-password",
    component: () => import("./views/ForgotPassword.vue"),
    meta: { title: "Reset password" }
  },

  {
    path: "/paste/:pasteId",
    name: "public-paste",
    component: () => import("./views/PublicPaste.vue")
  },

  // Reachable without an account: app stores require the first three, and the
  // mobile app sends people here to read about Pro.
  { path: "/privacy", name: "privacy", component: () => import("./views/legal/Privacy.vue"), meta: { title: "Privacy policy" } },
  { path: "/terms", name: "terms", component: () => import("./views/legal/Terms.vue"), meta: { title: "Terms of service" } },
  { path: "/support", name: "support", component: () => import("./views/legal/Support.vue"), meta: { title: "Support" } },
  {
    path: "/pricing",
    name: "public-pricing",
    component: () => import("./views/PublicPricing.vue"),
    meta: { title: "Plans" },
    // Someone already signed in wants the page that manages their subscription.
    beforeEnter: () => (activeToken() ? { name: "pricing" } : true)
  },

  {
    path: "/",
    component: AuthLayout,
    children: [
      { path: "clipboard", name: "clipboard", component: () => import("./views/Clipboard.vue"), meta: { title: "Clipboard" } },
      { path: "files", name: "files", component: () => import("./views/Files.vue"), meta: { title: "Files" } },
      { path: "spaces", name: "spaces", component: () => import("./views/Spaces.vue"), meta: { title: "Spaces" } },
      {
        path: "spaces/:spaceId",
        component: () => import("./views/spaces/SpaceLayout.vue"),
        meta: { title: "Space" },
        children: [
          // The clips keep the space's own path: it is where every link to a
          // space already points.
          { path: "", name: "space", component: () => import("./views/spaces/SpaceClips.vue") },
          {
            path: "files",
            name: "space.files",
            component: () => import("./views/spaces/SpaceFiles.vue"),
            meta: { title: "Files" }
          },
          {
            path: "members",
            name: "space.members",
            component: () => import("./views/spaces/SpaceMembers.vue"),
            meta: { title: "Members" }
          },
          {
            path: "reports",
            name: "space.reports",
            component: () => import("./views/spaces/SpaceReports.vue"),
            meta: { title: "Reports" }
          }
        ]
      },
      { path: "devices", name: "devices", component: () => import("./views/Devices.vue"), meta: { title: "Devices" } },
      { path: "plan", name: "pricing", component: () => import("./views/Pricing.vue"), meta: { title: "Plan" } },
      {
        path: "settings",
        component: () => import("./views/settings/SettingsLayout.vue"),
        meta: { title: "Settings" },
        children: [
          {
            path: "",
            name: "settings",
            // The query goes with it: it named the section, and the path does that now.
            redirect: (to) => ({ name: SETTINGS_TABS[String(to.query.tab)] || "settings.appearance", query: {} })
          },
          {
            path: "appearance",
            name: "settings.appearance",
            component: () => import("./views/settings/Appearance.vue"),
            meta: { title: "Appearance" }
          },
          {
            path: "storage",
            name: "settings.storage",
            component: () => import("./views/settings/Storage.vue"),
            meta: { title: "Storage" }
          },
          {
            path: "account",
            name: "settings.account",
            component: () => import("./views/settings/Account.vue"),
            meta: { title: "Account" }
          },
          {
            path: "security",
            name: "settings.security",
            component: () => import("./views/settings/Security.vue"),
            meta: { title: "Security" }
          },
          {
            path: "sessions",
            name: "settings.sessions",
            component: () => import("./views/settings/Sessions.vue"),
            meta: { title: "Sessions" }
          },
          {
            path: "blocked",
            name: "settings.blocked",
            component: () => import("./views/settings/Blocked.vue"),
            meta: { title: "Blocked" }
          }
        ]
      }
    ]
  },

  { path: "/:pathMatch(.*)*", name: "not-found", component: () => import("./views/NotFound.vue"), meta: { title: "Not found" } }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

export default router;
