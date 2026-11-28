
import {
  collection,
  addDoc,
  serverTimestamp,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db, auth } from "./config";

// Yeni görüşü Firestore-da saxlamaq
export const saveMeeting = async (meetingDetails, calendarEvent) => {
  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Google hesabına daxil olmamısan.");
    }

    if (!meetingDetails || !calendarEvent?.id) {
      throw new Error("Görüş məlumatları tam deyil.");
    }

    const meetingData = {
      userId: user.uid,

      date: meetingDetails.date || null,
      time: meetingDetails.time || null,
      duration: Number(meetingDetails.duration) || null,
      participant: meetingDetails.participant || null,
      platform: meetingDetails.platform || null,

      calendarEventId: calendarEvent.id,
      calendarLink: calendarEvent.htmlLink || null,
      meetLink: calendarEvent.hangoutLink || null,

      createdAt: serverTimestamp(),
    };

    const docRef = await addDoc(
      collection(db, "meetings"),
      meetingData
    );

    console.log("Meeting saved:", docRef.id);

    return docRef.id;

  } catch (error) {
    console.error("Meeting save error:", error);
    throw error;
  }
};


// İstifadəçinin bütün görüşlərini Firestore-dan oxumaq
export const getMeetings = async () => {
  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Google hesabına daxil olmamısan.");
    }

    const meetingsQuery = query(
      collection(db, "meetings"),
      where("userId", "==", user.uid)
    );

    const querySnapshot = await getDocs(meetingsQuery);

    const meetings = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // Ən yeni görüşlər əvvəl göstərilsin
    meetings.sort((a, b) => {
      const dateA = a.createdAt?.toMillis?.() || 0;
      const dateB = b.createdAt?.toMillis?.() || 0;

      return dateB - dateA;
    });

    console.log("Meetings loaded:", meetings.length);

    return meetings;

  } catch (error) {
    console.error("Meeting fetch error:", error);
    throw error;
  }
};
