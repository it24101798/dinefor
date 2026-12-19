import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import App from "./App";
import { installNativeExperience } from "./mobile/native/nativeExperience.js";
import { NativeConnectivity } from "./mobile/native/NativeExperience.jsx";

// ===== SINGLE CSS IMPORT =====
import "./index.css";
import "./mobile/styles/foundation.css";
import "./mobile/styles/navigation.css";
import "./mobile/styles/surfaces.css";
import "./design/complete-design.css";
import "./mobile/styles/reference-upgrade.css";
import "./mobile/native/native-experience.css";

installNativeExperience();


ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <AuthProvider>
        <App />
        <NativeConnectivity />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);