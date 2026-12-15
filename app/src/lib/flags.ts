import { flag } from "flags/next";
import { vercelAdapter } from "@flags-sdk/vercel";

export const planMode = flag<boolean>({
  key: "plan-mode",
  description: "Allow users to view/edit their forest management plans as a live document synced with the map.",
  defaultValue: false,
  adapter: vercelAdapter,
});
