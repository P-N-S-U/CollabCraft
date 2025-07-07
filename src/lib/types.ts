import type { Timestamp } from 'firebase/firestore';

export type Project = {
  id: string;
  title: string;
  description: string;
  interests: string[];
  members: string[];
  createdAt: Timestamp;
  ownerId: string;
  imageUrl?: string;
};

export type UserProfile = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  interests?: string[];
};

export type Task = {
  id: string;
  description: string;
  status: 'pending' | 'completed';
  createdAt: Timestamp;
  createdBy: string; // user uid
};

export type Message = {
  id: string;
  text: string;
  createdAt: Timestamp;
  userId: string;
  userDisplayName: string | null;
  userPhotoURL: string | null;
};
