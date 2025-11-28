import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { checkForUpdates, clearOldCaches } from "./pwa-update";

// Check for PWA updates immediately
checkForUpdates();
clearOldCaches();

createRoot(document.getElementById("root")!).render(<App />);
