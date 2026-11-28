
import { useState, useEffect, useRef } from "react";

import {
  parseMeetingRequest,
  getMissingDetails,
  updateMeetingDetails,
} from "../services/meetingParser";

import { saveMeeting } from "../firebase/meetingService";

function VoiceAssistant({ accessToken }) {
  const [isListening, setIsListening] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [meetingDetails, setMeetingDetails] = useState(null);
  const [missingQuestions, setMissingQuestions] = useState([]);
  const [answer, setAnswer] = useState("");

  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isCancelled, setIsCancelled] = useState(false);
  const [createdEvent, setCreatedEvent] = useState(null);

  const recognitionRef = useRef(null);

  // Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Brauzer səs tanıma funksiyasını dəstəkləmir."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "az-AZ";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let text = "";

      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript + " ";
      }

      setTranscript(text.trim());
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = (event) => {
      setError("Səs tanıma xətası: " + event.error);
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
    };
  }, []);

  // Mikrofonu idarə etmək
  const toggleListening = () => {
    if (!recognitionRef.current || isCreating) return;

    setError("");
    setSuccessMessage("");

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setTranscript("");

      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        setError("Mikrofonu başlatmaq mümkün olmadı.");
      }
    }
  };

  // Səsli sorğunu analiz etmək
  const analyzeRequest = () => {
    if (!transcript.trim()) {
      setError("Əvvəlcə görüş məlumatını daxil et.");
      return;
    }

    try {
      setError("");
      setSuccessMessage("");
      setCreatedEvent(null);

      const details = parseMeetingRequest(transcript);

      setMeetingDetails(details);
      setMissingQuestions(getMissingDetails(details));

      setIsConfirmed(false);
      setIsCancelled(false);
    } catch (err) {
      setError("Görüş məlumatlarını analiz etmək mümkün olmadı.");
    }
  };

  // Əlavə məlumatları qəbul etmək
  const handleAdditionalAnswer = () => {
    if (!answer.trim() || !meetingDetails) return;

    try {
      const updatedDetails = updateMeetingDetails(
        meetingDetails,
        answer
      );

      setMeetingDetails(updatedDetails);
      setMissingQuestions(getMissingDetails(updatedDetails));

      setIsConfirmed(false);
      setIsCancelled(false);
      setCreatedEvent(null);
      setError("");
      setAnswer("");
    } catch (err) {
      setError("Əlavə məlumatı emal etmək mümkün olmadı.");
    }
  };

  // Görüş yaratmaq
  const confirmMeeting = async () => {
    if (isCreating) return;

    if (!accessToken) {
      setError("Əvvəlcə Google hesabını qoşmalısan.");
      return;
    }

    if (!meetingDetails) {
      setError("Görüş məlumatları tapılmadı.");
      return;
    }

    if (getMissingDetails(meetingDetails).length > 0) {
      setError("Görüşün bütün məlumatlarını tamamla.");
      return;
    }

    const { date, time, duration } = meetingDetails;

    if (!date || !time || !Number.isFinite(Number(duration)) ||
        Number(duration) <= 0) {
      setError("Tarix, saat və müddət məlumatlarını yoxla.");
      return;
    }

    try {
      setIsCreating(true);
      setError("");
      setSuccessMessage("");
      setCreatedEvent(null);

      // Tokenin Calendar icazəsini yoxlamaq
      const tokenResponse = await fetch(
        "https://www.googleapis.com/oauth2/v3/tokeninfo",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            access_token: accessToken,
          }),
        }
      );

      const tokenInfo = await tokenResponse.json();

      if (!tokenResponse.ok) {
        throw new Error(
          "Google giriş müddəti bitib. Yenidən hesabına qoşul."
        );
      }

      const requiredScope =
        "https://www.googleapis.com/auth/calendar.events";

      const grantedScopes = tokenInfo.scope?.split(" ") || [];

      if (!grantedScopes.includes(requiredScope)) {
        throw new Error(
          "Google Calendar üçün lazımi icazə yoxdur. Hesabdan çıxıb yenidən qoşul."
        );
      }

      // Tarix və saatı hazırlamaq
      const startDate = new Date(
        `${date}T${time}:00+04:00`
      );

      if (Number.isNaN(startDate.getTime()) ||
          startDate <= new Date()) {
        throw new Error(
          "Görüş tarixi və saatı düzgün deyil və ya keçmişdədir."
        );
      }

      const endDate = new Date(
        startDate.getTime() +
        Number(duration) * 60 * 1000
      );

      // Google Calendar event
      const event = {
        summary: `${meetingDetails.participant || "İştirakçı"} ilə görüş`,
        description: "VoiceMeet AI vasitəsilə yaradılıb.",
        start: {
          dateTime: startDate.toISOString(),
          timeZone: "Asia/Baku",
        },
        end: {
          dateTime: endDate.toISOString(),
          timeZone: "Asia/Baku",
        },
        conferenceData: {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: {
              type: "hangoutsMeet",
            },
          },
        },
      };

      // Calendar API sorğusu
      const response = await fetch(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(event),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Calendar API error:", data);

        throw new Error(
          data.error?.message ||
          "Google Calendar-da görüş yaratmaq mümkün olmadı."
        );
      }

      // Calendar görüşünü dərhal ekranda göstəririk
      setCreatedEvent(data);
      setIsConfirmed(true);
      setIsCancelled(false);

      // Firestore-da saxlamaq
      try {
        await saveMeeting(meetingDetails, data);

        setSuccessMessage(
          "Görüş Google Calendar və Firestore-da uğurla saxlanıldı!"
        );
      } catch (firestoreError) {
        console.error("Firestore save error:", firestoreError);

        setSuccessMessage(
          "Görüş Google Calendar-da yaradıldı, lakin Firestore-da saxlanılmadı: " +
          firestoreError.message
        );
      }

    } catch (err) {
      console.error("Meeting creation error:", err);
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  // Görüş yaratma prosesini ləğv etmək
  const cancelMeeting = () => {
    if (isCreating) return;

    setIsConfirmed(false);
    setIsCancelled(true);
    setCreatedEvent(null);
    setSuccessMessage("");
    setError("");
  };

  return (
    <div className="assistant-card">

      <div className="assistant-heading">
        <div>
          <span className="live-badge">
            ● AI VOICE ASSISTANT
          </span>

          <h2>How can I help you today?</h2>

          <p>
            Speak naturally. I'll understand your request.
          </p>
        </div>

        <div className="assistant-icon">✦</div>
      </div>

      {/* Mikrofon */}
      <div className="voice-area">
        <button
          className={`voice-circle ${
            isListening ? "listening" : ""
          }`}
          onClick={toggleListening}
          disabled={isCreating}
        >
          <span>🎙</span>
        </button>

        <p className="voice-title">
          {isListening
            ? "Listening..."
            : "Tap to start speaking"}
        </p>

        <p className="voice-subtitle">
          {isListening
            ? "I'm listening to your voice"
            : "Your AI assistant is ready to listen"}
        </p>
      </div>

      {/* Tanınan mətn */}
      {transcript && (
        <div className="transcript-box">
          <strong>Recognized speech:</strong>
          <p>{transcript}</p>
        </div>
      )}

      {transcript && (
        <button
          onClick={analyzeRequest}
          className="analyze-button"
          disabled={isCreating}
        >
          Analyze Meeting Request
        </button>
      )}

      {/* Görüş məlumatları */}
      {meetingDetails && (
        <div className="transcript-box">
          <h3>Meeting Details</h3>

          <p>Date: {meetingDetails.date || "Not detected"}</p>
          <p>Time: {meetingDetails.time || "Not detected"}</p>

          <p>
            Duration:{" "}
            {meetingDetails.duration
              ? `${meetingDetails.duration} minutes`
              : "Not detected"}
          </p>

          <p>
            Participant:{" "}
            {meetingDetails.participant || "Not detected"}
          </p>

          <p>
            Platform:{" "}
            {meetingDetails.platform || "Not detected"}
          </p>
        </div>
      )}

      {/* Görüş təsdiqi */}
      {missingQuestions.length === 0 &&
        meetingDetails &&
        !isConfirmed &&
        !isCancelled && (
          <div className="transcript-box">
            <h3>Confirm Your Meeting</h3>

            <p>
              {meetingDetails.participant || "İştirakçı"} ilə{" "}
              {meetingDetails.date} tarixində, saat{" "}
              {meetingDetails.time}-da,{" "}
              {meetingDetails.duration} dəqiqəlik{" "}
              {meetingDetails.platform || "görüş"} yaradılacaq.
            </p>

            <p>Görüşü yaratmaq istəyirsiniz?</p>

            <button
              onClick={confirmMeeting}
              className="analyze-button"
              disabled={isCreating}
            >
              {isCreating
                ? "Creating Meeting..."
                : "Confirm Meeting"}
            </button>

            <button
              onClick={cancelMeeting}
              className="analyze-button"
              disabled={isCreating}
            >
              Cancel
            </button>
          </div>
        )}

      {/* Uğurlu yaradılmış görüş */}
      {isConfirmed && createdEvent && (
        <div className="transcript-box">
          <h3>Meeting Created Successfully!</h3>

          <p>Görüş Google Calendar-a əlavə edildi.</p>

          <p>Görüş: {createdEvent.summary}</p>

          {createdEvent.hangoutLink ? (
            <p>
              Google Meet:{" "}
              <a
                href={createdEvent.hangoutLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Görüşə qoşul
              </a>
            </p>
          ) : (
            <p>
              Google Meet linki hələ yaradılır və ya mövcud deyil.
            </p>
          )}

          {createdEvent.htmlLink && (
            <p>
              <a
                href={createdEvent.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Calendar-da aç
              </a>
            </p>
          )}
        </div>
      )}

      {/* Ləğv */}
      {isCancelled && (
        <div className="transcript-box">
          <h3>Meeting Cancelled</h3>
          <p>Görüş yaratmaq prosesi ləğv edildi.</p>
        </div>
      )}

      {/* Əlavə məlumat */}
      {missingQuestions.length > 0 && (
        <div className="transcript-box">
          <h3>Additional Information Required</h3>

          {missingQuestions.map((question, index) => (
            <p key={index}>
              {index + 1}. {question}
            </p>
          ))}

          <input
            type="text"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Cavabınızı daxil edin..."
          />

          <button
            onClick={handleAdditionalAnswer}
            className="analyze-button"
          >
            Submit Answer
          </button>
        </div>
      )}

      {missingQuestions.length === 0 && meetingDetails && (
        <p>All meeting details are ready!</p>
      )}

      {/* Xəta və uğur mesajları */}
      {error && (
        <p className="error-message">
          {error}
        </p>
      )}

      {successMessage && (
        <p className="success-message">
          {successMessage}
        </p>
      )}

      {/* Nümunə */}
      <div className="example-prompt">
        <span>Try saying:</span>
        "3 dekabr saat 10:30-da Aysellə görüş yarat"
      </div>

    </div>
  );
}

export default VoiceAssistant;
