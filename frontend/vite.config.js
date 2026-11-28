import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
        },
    },
    test: {
        environment: "jsdom",
        globals: true,
        setupFiles: ["./tests/test/setup.js"],
        include: [
            "tests/*.test.{js,jsx}",
            "tests/api/*.test.{js,jsx}",
            "tests/components/*.test.{js,jsx}",
            "tests/pages/*.test.{js,jsx}",
        ],
        css: false,
    },
    server: {
        port: 5173,
        proxy: {
            "/api": {
                target: process.env.API_PROXY_TARGET ??
                    process.env.VITE_API_URL ??
                    "http://localhost:8000",
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/api/, ""),
            },
        },
    },
});
