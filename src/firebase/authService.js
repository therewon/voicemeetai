import {
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
} from "firebase/auth";

import { auth } from "./config";

const provider = new GoogleAuthProvider();

export const loginWithGoogle = async () => {
  await setPersistence(auth, browserLocalPersistence);

  const result = await signInWithPopup(auth, provider);

  return {
    user: result.user,
  };
};

export const logoutFromFirebase = async () => {
  await signOut(auth);
};