import { useState, useEffect } from "react";
import VoiceAssistant from "./components/VoiceAssistant";
import GoogleCalendarAuth from "./components/GoogleCalendarAuth";
import "./App.css";
import { getMeetings } from "./firebase/meetingService";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase/config";

function App() {
  const [accessToken, setAccessToken] = useState(null);
  const [meetings, setMeetings] = useState([]);
  const [loadingMeetings, setLoadingMeetings] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setMeetings([]);
      return;
    }

    const loadMeetings = async () => {
      try {
        setLoadingMeetings(true);

        const data = await getMeetings();
        setMeetings(data);

        console.log("Meetings loaded into state:", data);
      } catch (error) {
        console.error("Meeting loading error:", error);
      } finally {
        setLoadingMeetings(false);
      }
    };

    loadMeetings();
  }, [accessToken]);

  const totalMeetings = meetings.length;

  const today = new Date();

  const upcomingMeetings = meetings.filter((meeting) => {
    const meetingDate = new Date(`${meeting.date}T${meeting.time}:00+04:00`);

    return meetingDate >= today;
  });

  const completedMeetings = meetings.filter((meeting) => {
    const meetingDate = new Date(`${meeting.date}T${meeting.time}:00+04:00`);

    return meetingDate < today;
  });

  console.log("Firebase user:", firebaseUser?.email);
  console.log("Auth loading:", authLoading);
  console.log("Calendar token:", !!accessToken);
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">V</div>
          <span>
            VoiceMeet<span className="ai"> AI</span>
          </span>
        </div>

        <div className="menu-label">MENU</div>

        <nav>
          <a className="nav-item active" href="#">
            <span>⌂</span> Dashboard
          </a>
          <a className="nav-item" href="#">
            <span>▣</span> Meetings
          </a>
          <a className="nav-item" href="#">
            <span>◷</span> History
          </a>
          <a className="nav-item" href="#">
            <span>⚙</span> Settings
          </a>
        </nav>

        <div className="sidebar-bottom">
          <GoogleCalendarAuth
            isConnected={!!accessToken}
            firebaseUser={firebaseUser}
            onTokenReceived={setAccessToken}
            onDisconnect={() => {
              setAccessToken(null);
              setFirebaseUser(null);
            }}
          />
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h2>Dashboard</h2>
            <p>Welcome back! Manage your meetings with AI.</p>
          </div>
          <div className="topbar-right">
            <span className="status-dot"></span>
            <span>AI Assistant Online</span>
            <div className="profile">U</div>
          </div>
        </header>

        <section className="welcome">
          <div>
            <span className="eyebrow">YOUR PERSONAL AI ASSISTANT</span>
            <h1>
              Meetings made <span>effortless.</span>
            </h1>
            <p>
              Just tell me what meeting you want to create. I'll handle the
              rest.
            </p>
          </div>
          <div className="welcome-decoration">✦</div>
        </section>

        <VoiceAssistant accessToken={accessToken} />

        <section className="stats">
          <div className="stat-card">
            <span className="stat-icon purple">▣</span>
            <p>Total Meetings</p>
            <h2>{totalMeetings}</h2>
            <small>All created meetings</small>
          </div>

          <div className="stat-card">
            <span className="stat-icon blue">◷</span>
            <p>Upcoming Meetings</p>
            <h2>{upcomingMeetings.length}</h2>
            <small>Scheduled meetings</small>
          </div>

          <div className="stat-card">
            <span className="stat-icon green">✓</span>
            <p>Completed</p>
            <h2>{completedMeetings.length}</h2>
            <small>Successfully completed</small>
          </div>
        </section>

        <section className="bottom-grid">
          <div className="content-card">
            <div className="section-heading">
              <h3>Upcoming Meetings</h3>
              <button>View all →</button>
            </div>
            <div className="empty-state">
              <div>📅</div>
              <strong>No meetings yet</strong>
              <p>Your upcoming meetings will appear here.</p>
            </div>
          </div>

          <div className="content-card">
            <div className="section-heading">
              <h3>Recent Activity</h3>
              <span className="activity-label">LATEST</span>
            </div>
            <div className="empty-state">
              <div>◷</div>
              <strong>No recent activity</strong>
              <p>Your activity history will appear here.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
