import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the build works at https://<user>.github.io/<repo>/.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    // Libraries get their own files: they rarely change, so browsers keep
    // them cached when only the app's code is redeployed.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Storage is left out: only the photo pages need it, and they load it later.
            { name: "firebase", test: /node_modules[\\/](@firebase[\\/](?!storage)|firebase[\\/](?!storage)|re2js|tslib|idb)/ },
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|cookie|set-cookie-parser)[\\/]/ },
          ],
        },
      },
    },
    // The largest file is the HEIC decoder (about 3.2 MB, 810 kB gzipped),
    // which is only downloaded when a HEIC photo needs converting.
    chunkSizeWarningLimit: 3300,
  },
});
