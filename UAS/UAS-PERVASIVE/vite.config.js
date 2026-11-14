import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import jsonApiPlugin from "./server/jsonApiPlugin.js";

export default defineConfig({
  plugins: [react(), jsonApiPlugin()],
});
