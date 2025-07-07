import type { Timestamp } from 'firebase/firestore';

export type Project = {
  id: string;
  title: string;
  description: string;
  interests: string[];
  members: string[];
  createdAt: Timestamp;
};
