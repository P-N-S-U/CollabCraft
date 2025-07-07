"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import { Header } from '@/components/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase/client';
import { collection, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { ArrowLeft, PlusCircle } from 'lucide-react';
import Link from 'next/link';
import { generateProjectImage } from '@/ai/flows/generate-project-image';

// Copied from interest-selector, consider moving to a shared constants file later
const ALL_INTERESTS = [
  '.NET', 'AI/ML', 'AR/VR', 'Angular', 'C#', 'C++', 'Cloud Computing', 'Computer Vision', 
  'Cybersecurity', 'Data Science', 'Django', 'Docker', 'Firebase', 'Go', 
  'Game Development', 'GraphQL', 'Java', 'Kotlin', 'Kubernetes', 'Laravel', 'MongoDB', 'Mobile Dev', 
  'Next.js', 'Node.js', 'PHP', 'PostgreSQL', 'Python', 'React', 'Rust', 'Spring Boot', 'Svelte', 
  'Supabase', 'Swift', 'Tailwind CSS', 'TypeScript', 'UI/UX Design', 'Vue.js', 'Web3'
];

export default function NewProjectPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev =>
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({ title: 'Error', description: 'You must be logged in to create a project.', variant: 'destructive' });
      return;
    }

    if (!title.trim() || !description.trim() || selectedInterests.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please fill out the title, description, and select at least one technology.",
        variant: "destructive"
      });
      return;
    }

    setIsSaving(true);
    try {
      const newProjectDoc = await addDoc(collection(db, 'projects'), {
        ownerId: user.uid,
        title: title.trim(),
        description: description.trim(),
        interests: selectedInterests,
        members: [user.uid],
        createdAt: serverTimestamp(),
      });
      toast({ title: 'Success!', description: 'Your project has been created. Generating an image...' });
      router.push(`/project/${newProjectDoc.id}`);

      // Asynchronously generate and update the image
      generateProjectImage({
          projectTitle: title.trim(),
          projectDescription: description.trim(),
      }).then(async (result) => {
          if (result.imageUrl) {
              const projectRef = doc(db, 'projects', newProjectDoc.id);
              await updateDoc(projectRef, { imageUrl: result.imageUrl });
          }
      }).catch(error => {
          console.error("Error generating project image:", error);
          // Silently fail for now, or show a non-blocking toast
      });

    } catch (error) {
      console.error("Error creating project:", error);
      toast({ title: 'Error', description: 'Could not create the project.', variant: 'destructive' });
      setIsSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto p-4 md:p-8">
        <Button variant="ghost" asChild className="mb-6">
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to All Projects
          </Link>
        </Button>
        <div className="max-w-3xl mx-auto">
          <Card>
            <form onSubmit={handleCreateProject}>
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl font-headline">
                    <PlusCircle className="h-7 w-7 text-primary" />
                    Create a New Project
                </CardTitle>
                <CardDescription>
                  Bring your idea to life. Fill out the details below to find collaborators.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="title" className="font-semibold">Project Title</label>
                  <Input 
                    id="title" 
                    placeholder="e.g., AI-Powered Recipe Generator" 
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="description" className="font-semibold">Project Description</label>
                  <Textarea
                    id="description"
                    placeholder="Describe your project in detail. What problem does it solve? What's the goal?"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                    rows={5}
                  />
                </div>
                <div className="space-y-2">
                  <label className="font-semibold">Technologies / Interests</label>
                  <p className="text-sm text-muted-foreground">Select the technologies that will be used in this project.</p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {ALL_INTERESTS.map(interest => (
                      <Button
                        key={interest}
                        type="button"
                        variant={selectedInterests.includes(interest) ? 'default' : 'outline'}
                        onClick={() => toggleInterest(interest)}
                        className="rounded-full transition-all"
                      >
                        {interest}
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" disabled={isSaving} className="w-full md:w-auto ml-auto">
                  {isSaving ? 'Creating...' : 'Create Project'}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      </main>
    </div>
  );
}
