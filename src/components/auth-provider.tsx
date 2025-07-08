"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '@/lib/firebase/client';
import { doc, getDoc, setDoc } from 'firebase/firestore';

type UserData = {
  interests?: string[];
  displayName?: string;
  email?: string;
  photoURL?: string;
};

type AuthContextType = {
  user: User | null;
  userData: UserData | null;
  loading: boolean;
  error: Error | null;
  refreshUserData: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  userData: null,
  loading: true,
  error: null,
  refreshUserData: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchUserData = useCallback(async (currentUser: User | null) => {
    if (currentUser) {
      setError(null);
      try {
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userDoc = await getDoc(userDocRef);
        setUserData(userDoc.exists() ? (userDoc.data() as UserData) : null);
      } catch (err) {
        console.error("Error fetching user data:", err);
        setError(err as Error);
        setUserData(null);
      }
    } else {
      setUserData(null);
      setError(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Check if the user document exists, and create it if it doesn't.
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userDoc = await getDoc(userDocRef);
        if (!userDoc.exists()) {
          try {
            await setDoc(userDocRef, {
              uid: currentUser.uid,
              displayName: currentUser.displayName,
              email: currentUser.email,
              photoURL: currentUser.photoURL,
            }, { merge: true });
          } catch (err) {
            console.error("Error creating user document:", err);
            setError(err as Error);
          }
        }
      }
      // Always fetch user data after checking for existence
      await fetchUserData(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [fetchUserData]);
  
  const refreshUserData = useCallback(async () => {
    if (user) {
      await fetchUserData(user);
    }
  }, [user, fetchUserData]);

  const value = useMemo(() => ({ user, userData, loading, error, refreshUserData }), [user, userData, loading, error, refreshUserData]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
