
import { useGoogleLogin } from "@react-oauth/google";
import { useState } from "react";

import {
  loginWithGoogle,
  logoutFromFirebase,
} from "../firebase/authService";

function GoogleCalendarAuth({
  onTokenReceived,
  onDisconnect,
  isConnected,
  firebaseUser,
}) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const calendarLogin = useGoogleLogin({
    scope: "https://www.googleapis.com/auth/calendar.events",
    onSuccess: (tokenResponse) => {
      onTokenReceived(tokenResponse.access_token);
      setError("");
      setLoading(false);
    },
    onError: () => {
      setError("Google Calendar bağlantısı alınmadı.");
      setLoading(false);
    },
  });

  const handleLogin = async () => {
    try {
      setLoading(true);
      setError("");

      if (!firebaseUser) {
        await loginWithGoogle();
      }

      calendarLogin();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await logoutFromFirebase();
      onDisconnect();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="google-auth">
      {firebaseUser ? (
        <>
          <p>{firebaseUser.email}</p>

          {isConnected ? (
            <p>Google Calendar bağlantısı aktivdir.</p>
          ) : (
            <button onClick={handleLogin} disabled={loading}>
              {loading ? "Connecting..." : "Reconnect Calendar"}
            </button>
          )}

          <button onClick={handleDisconnect}>
            Disconnect
          </button>
        </>
      ) : (
        <button onClick={handleLogin} disabled={loading}>
          {loading ? "Connecting..." : "Continue with Google"}
        </button>
      )}

      {error && <p className="error-message">{error}</p>}
    </div>
  );
}

export default GoogleCalendarAuth;
