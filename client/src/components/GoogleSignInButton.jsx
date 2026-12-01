
import React, { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";

/* =========================================================
   DINEFOR GOOGLE AUTHENTICATION
   Web: Google Identity Services
   Android: Native Capgo Social Login
   ========================================================= */

const GOOGLE_SCRIPT_ID = "dinefor-google-identity-services";
const GOOGLE_SCRIPT_URL = "https://accounts.google.com/gsi/client";

/* =========================================================
   01. GOOGLE WEB SCRIPT LOADER
   ========================================================= */

function loadGoogleIdentityScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google);
      return;
    }

    const existingScript = document.getElementById(GOOGLE_SCRIPT_ID);

    if (existingScript) {
      const handleLoad = () => resolve(window.google);
      const handleError = () =>
        reject(new Error("Google Identity Services failed to load."));

      existingScript.addEventListener("load", handleLoad, { once: true });
      existingScript.addEventListener("error", handleError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = GOOGLE_SCRIPT_ID;
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;

    script.addEventListener(
      "load",
      () => resolve(window.google),
      { once: true }
    );

    script.addEventListener(
      "error",
      () => reject(new Error("Google Identity Services failed to load.")),
      { once: true }
    );

    document.head.appendChild(script);
  });
}

/* =========================================================
   02. EXISTING WEBSITE GOOGLE SIGN-IN
   ========================================================= */

function WebGoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
}) {
  const buttonContainerRef = useRef(null);
  const callbacks = useRef({ onCredential, onError });

  callbacks.current = { onCredential, onError };

  const mountedRef = useRef(true);
  const [status, setStatus] = useState("loading");

  const clientId = String(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ""
  ).trim();

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) {
      setStatus("not-configured");
      return undefined;
    }

    let cancelled = false;
    let resizeObserver;

    const initializeGoogle = async () => {
      try {
        setStatus("loading");

        const google = await loadGoogleIdentityScript();

        if (
          cancelled ||
          !mountedRef.current ||
          !buttonContainerRef.current
        ) {
          return;
        }

        if (!google?.accounts?.id) {
          throw new Error("Google Identity Services is unavailable.");
        }

        google.accounts.id.initialize({
          client_id: clientId,

          callback: (response) => {
            const credential = response?.credential;

            if (!credential) {
              callbacks.current.onError?.(
                "Google did not return a valid sign-in credential."
              );
              return;
            }

            callbacks.current.onCredential?.(credential);
          },

          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
        });

        const container = buttonContainerRef.current;
        let lastWidth = 0;

        const renderSizedButton = () => {
          if (cancelled) return;

          const width = Math.max(
            200,
            Math.min(
              400,
              Math.floor(container.parentElement.clientWidth)
            )
          );

          if (width === lastWidth) return;

          lastWidth = width;
          container.innerHTML = "";

          google.accounts.id.renderButton(container, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "continue_with",
            shape: "pill",
            logo_alignment: "left",
            width,
          });
        };

        renderSizedButton();

        resizeObserver = new ResizeObserver(renderSizedButton);
        resizeObserver.observe(container.parentElement);

        if (!cancelled && mountedRef.current) {
          setStatus("ready");
        }
      } catch (error) {
        console.error(
          "Google Sign-In initialization error:",
          error
        );

        if (!cancelled && mountedRef.current) {
          setStatus("error");

          callbacks.current.onError?.(
            "Google Sign-In could not be loaded. You can still use email and password."
          );
        }
      }
    };

    initializeGoogle();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
    };
  }, [clientId]);

  if (status === "not-configured") {
    return (
      <div
        className="rounded-xl border border-border-subtle bg-surface-container-low p-3 text-center"
        role="status"
      >
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          Use your email and password to continue.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      {status === "loading" && (
        <button
          type="button"
          disabled
          className="btn-outline w-full flex items-center justify-center gap-2 opacity-70"
        >
          <span className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent" />
          Loading Google Sign-In…
        </button>
      )}

      {status === "error" && (
        <div
          className="rounded-xl bg-error/10 p-3 text-center text-error"
          role="alert"
        >
          <p className="font-label-sm text-label-sm">
            Google Sign-In is temporarily unavailable.
          </p>
        </div>
      )}

      <div
        ref={buttonContainerRef}
        aria-hidden={status !== "ready"}
        className={[
          "w-full flex justify-center overflow-hidden",
          status === "ready" ? "block" : "hidden",
          disabled ? "pointer-events-none opacity-60" : "",
        ].join(" ")}
      />
    </div>
  );
}

/* =========================================================
   03. NATIVE GOOGLE AUTHENTICATION INITIALIZATION
   ========================================================= */

let nativeGoogleInitialization;

function initializeNativeGoogle(clientId) {
  if (!nativeGoogleInitialization) {
    nativeGoogleInitialization = import(
      "@capgo/capacitor-social-login"
    )
      .then(async ({ SocialLogin }) => {
        await SocialLogin.initialize({
          google: {
            webClientId: clientId,
            mode: "online",
          },
        });

        return SocialLogin;
      })
      .catch((error) => {
        nativeGoogleInitialization = undefined;
        throw error;
      });
  }

  return nativeGoogleInitialization;
}

/* =========================================================
   04. NATIVE ANDROID GOOGLE SIGN-IN COMPONENT
   ========================================================= */

function NativeGoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
}) {
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  const clientId = String(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || ""
  ).trim();

  const handleGoogleLogin = async () => {
    if (busy.current || disabled) return;

    if (!clientId) {
      onError?.("Google Sign-In is not configured.");
      return;
    }

    busy.current = true;
    setLoading(true);

    try {
      const SocialLogin =
        await initializeNativeGoogle(clientId);

      const response = await SocialLogin.login({
        provider: "google",
        options: {},
      });

      const idToken = response?.result?.idToken;

      if (!idToken) {
        throw new Error("Google credential unavailable");
      }

      // Pass the Google ID token to the existing
      // DineFor backend authentication callback.
      await onCredential?.(idToken);
    } catch (error) {
      // Do not log tokens or Google account information.
      if (import.meta.env.DEV) {
        console.warn(
          "Native Google Sign-In failed:",
          error?.code || error?.name || "Unknown error"
        );
      }

      onError?.(
        "Google Sign-In could not be completed. Please try again or use email and password."
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  if (!clientId) {
    return (
      <div
        className="rounded-xl border border-border-subtle bg-surface-container-low p-3 text-center"
        role="status"
      >
        <p className="font-label-sm text-label-sm text-on-surface-variant">
          Use your email and password to continue.
        </p>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={handleGoogleLogin}
      aria-busy={loading}
      className={[
        "btn-outline w-full flex items-center justify-center gap-3",
        disabled || loading ? "opacity-60" : "",
      ].join(" ")}
    >
      {loading ? (
        <span className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent" />
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#4285F4"
            d="M43.61 24.46c0-1.36-.12-2.66-.34-3.91H24v7.4h11.05c-.48 2.43-1.84 4.49-3.89 5.88v4.9h6.62c3.87-3.57 5.83-8.83 5.83-14.27z"
          />
          <path
            fill="#34A853"
            d="M24 44c5.4 0 9.93-1.79 13.24-4.85l-6.62-5.13c-1.84 1.23-4.18 1.96-6.62 1.96-5.22 0-9.65-3.52-11.23-8.25H5.94v5.3C9.22 39.53 16.06 44 24 44z"
          />
          <path
            fill="#FBBC05"
            d="M12.77 27.73A12 12 0 0 1 12.1 24c0-1.3.22-2.55.67-3.73v-5.3H5.94A20 20 0 0 0 4 24c0 3.22.77 6.27 1.94 9.03l6.83-5.3z"
          />
          <path
            fill="#EA4335"
            d="M24 12.02c2.95 0 5.6 1.02 7.68 3.01l5.76-5.76C33.92 5.98 29.4 4 24 4 16.06 4 9.22 8.47 5.94 14.97l6.83 5.3C14.35 15.54 18.78 12.02 24 12.02z"
          />
        </svg>
      )}

      {loading
        ? "Signing in with Google..."
        : "Continue with Google"}
    </button>
  );
}

/* =========================================================
   05. PLATFORM-SPECIFIC AUTHENTICATION ROUTER
   ========================================================= */

function GoogleSignInButton(props) {
  const platform = Capacitor.getPlatform();

  // Android uses native Google authentication.
  if (platform === "android") {
    return <NativeGoogleSignInButton {...props} />;
  }

  // Website retains the existing Google Identity Services.
  // Native iOS authentication will be configured separately.
  return <WebGoogleSignInButton {...props} />;
}

export default GoogleSignInButton;
