import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "qopt-model-web",
    compatibilityDate: "2026-11-22",
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page"
    }
  }
});

