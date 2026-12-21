import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,
  buckets: {
    "provider-application-evidence": {
      access: "private",
    },
  },
  functions: {
    pcstorage: {
      name: "Project Conqueror private evidence API",
      source: "neon/functions/pcstorage/index.mjs",
    },
  },
});
