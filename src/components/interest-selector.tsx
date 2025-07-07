"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from './auth-provider';

const ALL_INTERESTS = [
  '.NET', 'AI/ML', 'AR/VR', 'Angular', 'C#', 'C++', 'Cloud Computing', 'Computer Vision', 
  'Cybersecurity', 'Data Science', 'Django', 'Docker', 'Firebase', 'Go', 
  'Game Development', 'GraphQL', 'Java', 'Kotlin', 'Kubernetes', 'Laravel', 'MongoDB', 'Mobile Dev', 
  'Next.js', 'Node.js', 'PHP', 'PostgreSQL', 'Python', 'React', 'Rust', 'Spring Boot', 'Svelte', 
  'Supabase', 'Swift', 'Tailwind CSS', 'TypeScript', 'UI/UX Design', 'Vue.js', 'Web3'
];

export default function InterestSelector({ onSave, initialInterests }: { onSave: () => Promise<void>, initialInterests?: string[] }) {
  const { user } = useAuth();
  const [selectedInterests, setSelectedInterests] = useState<string[]>(initialInterests || []);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev =>
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  const handleSave = async () => {
    if (selectedInterests.length < 3) {
      toast({
        title: "Select at least 3 interests",
        description: "This helps us generate better project ideas for you.",
        variant: "destructive"
      });
      return;
    }

    if (!user) return;
    setIsSaving(true);
    try {
      const userDocRef = doc(db, 'users', user.uid);
      await setDoc(userDocRef, { interests: selectedInterests }, { merge: true });
      toast({ title: 'Success!', description: 'Your interests have been saved.' });
      await onSave();
    } catch (error) {
      console.error("Error saving interests:", error);
      toast({ title: 'Error', description: 'Could not save your interests.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-3xl animate-in fade-in-50">
        <CardHeader>
          <CardTitle className="text-2xl font-headline">What are your interests?</CardTitle>
          <CardDescription>Select at least 3 technologies you're passionate about. This will help us tailor project ideas for you.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {ALL_INTERESTS.map(interest => (
              <Button
                key={interest}
                variant={selectedInterests.includes(interest) ? 'default' : 'outline'}
                onClick={() => toggleInterest(interest)}
                className="rounded-full transition-all"
              >
                {interest}
              </Button>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSave} disabled={isSaving || selectedInterests.length < 3} className="w-full md:w-auto ml-auto">
            {isSaving ? 'Saving...' : (initialInterests ? 'Save Changes' : 'Save and Continue')}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
