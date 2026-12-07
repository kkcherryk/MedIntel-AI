import { useEffect, useRef } from "react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

/**
 * Renders Google's official "Sign in with Google" button and calls
 * onCredential(idTokenJwt) once the user completes the Google popup.
 *
 * Requires:
 *  - index.html to load https://accounts.google.com/gsi/client (already added)
 *  - VITE_GOOGLE_CLIENT_ID set in frontend/.env (same value as the backend's
 *    GOOGLE_CLIENT_ID - they must match, it's the same OAuth client)
 */
export default function GoogleSignInButton({ onCredential, onError }) {
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!CLIENT_ID) return; // not configured - render nothing rather than a broken button

    let cancelled = false;

    function init() {
      if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (response) => {
          if (response?.credential) onCredential(response.credential);
          else onError?.("No credential returned by Google");
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: "outline",
        size: "large",
        width: 344,
        text: "continue_with",
      });
    }

    // The GSI script loads async (deferred), so poll briefly until it's ready
    if (window.google?.accounts?.id) {
      init();
    } else {
      const interval = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(interval);
          init();
        }
      }, 100);
      setTimeout(() => clearInterval(interval), 8000); // give up after 8s
      return () => clearInterval(interval);
    }

    return () => { cancelled = true; };
  }, [onCredential, onError]);

  if (!CLIENT_ID) {
    // Only developers see the hint; on a live site the button is simply absent.
    if (!import.meta.env.DEV) return null;
    return (
      <div className="text-xs text-slate-400 text-center border border-dashed border-slate-200 rounded-lg py-2.5">
        Google Sign-In not configured (missing VITE_GOOGLE_CLIENT_ID)
      </div>
    );
  }

  return <div ref={buttonRef} className="flex justify-center" />;
}
