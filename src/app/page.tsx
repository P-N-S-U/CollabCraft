"use client";

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import InterestSelector from '@/components/interest-selector';
import ProjectIdeaCard from '@/components/project-idea-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { generateProjectIdeas } from '@/ai/flows/generate-project-ideas';
import { generateProjectImage } from '@/ai/flows/generate-project-image';
import { db } from '@/lib/firebase/client';
import { collection, writeBatch, doc, getDocs, query, where, arrayUnion, updateDoc, Timestamp, orderBy, addDoc, serverTimestamp, arrayRemove } from 'firebase/firestore';
import { Header } from '@/components/header';
import { Lightbulb, Rocket, AlertTriangle, PlusCircle } from 'lucide-react';
import { Card, CardHeader, CardContent, CardFooter, CardTitle } from '@/components/ui/card';
import type { Project } from '@/lib/types';
import Link from 'next/link';

export default function HomePage() {
  const router = useRouter();
  const { user, userData, loading: authLoading, error: authError, refreshUserData } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [isGenerating, startGenerating] = useTransition();

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && userData?.interests && userData.interests.length > 0) {
      fetchProjects();
    } else if (user && !authLoading) {
      setLoadingProjects(false);
    }
  }, [user, userData, authLoading]);
  
  const fetchProjects = async () => {
    if (!userData?.interests) return;
    setLoadingProjects(true);
    try {
      const q = query(
        collection(db, "projects"), 
        where("interests", "array-contains-any", userData.interests),
        orderBy("createdAt", "desc")
      );
      const querySnapshot = await getDocs(q);
      const fetchedProjects: Project[] = [];
      querySnapshot.forEach((doc) => {
        fetchedProjects.push({ id: doc.id, ...doc.data() } as Project);
      });
      setProjects(fetchedProjects);
    } catch (error) {
      console.error("Error fetching projects: ", error);
      toast({ variant: "destructive", title: "Error", description: "Could not fetch project ideas." });
    } finally {
      setLoadingProjects(false);
    }
  };

  const handleGenerateIdeas = async () => {
    if (!userData?.interests || userData.interests.length === 0) {
      toast({
        title: "Select your interests",
        description: "Please select your interests first to generate project ideas.",
        variant: "destructive"
      });
      return;
    }

    startGenerating(async () => {
      try {
        const result = await generateProjectIdeas({ interests: userData.interests! });

        const projectsToCreate: { id: string; data: Omit<Project, 'id' | 'createdAt'> & {createdAt: any} }[] = [];
        result.ideas.forEach(idea => {
            const newProjectRef = doc(collection(db, 'projects'));
            projectsToCreate.push({
                id: newProjectRef.id,
                data: {
                    ...idea,
                    interests: userData.interests!,
                    ownerId: user!.uid,
                    members: [],
                    createdAt: serverTimestamp(),
                }
            });
        });

        const batch = writeBatch(db);
        projectsToCreate.forEach(p => {
            const projectRef = doc(db, 'projects', p.id);
            batch.set(projectRef, p.data);
        });
        await batch.commit();
        
        const newProjectsForState = projectsToCreate.map(p => ({
            ...p.data,
            id: p.id,
            createdAt: Timestamp.now(),
        })) as Project[];
        
        toast({ title: "Success", description: "New project ideas generated! Creating images..." });
        setProjects(prevProjects => [...newProjectsForState, ...prevProjects]);

        projectsToCreate.forEach(p => {
            generateProjectImage({
                projectTitle: p.data.title,
                projectDescription: p.data.description,
            }).then(async (imageResult) => {
                if (imageResult.imageUrl) {
                    const projectRef = doc(db, 'projects', p.id);
                    await updateDoc(projectRef, { imageUrl: imageResult.imageUrl });
                    setProjects(prev => prev.map(proj => 
                        proj.id === p.id ? { ...proj, imageUrl: imageResult.imageUrl } : proj
                    ));
                }
            }).catch(error => {
                console.error(`Error generating image for project ${p.id}:`, error);
            });
        });

      } catch (error) {
        console.error("Error generating ideas:", error);
        toast({
          title: "AI Error",
          description: "Failed to generate project ideas. Please try again later.",
          variant: "destructive"
        });
      }
    });
  };

  const handleJoinProject = async (projectId: string) => {
    if (!user) return;
    
    try {
        const projectRef = doc(db, "projects", projectId);
        await updateDoc(projectRef, {
            members: arrayUnion(user.uid)
        });

        setProjects(prevProjects =>
            prevProjects.map(p =>
                p.id === projectId && !p.members.includes(user.uid)
                    ? { ...p, members: [...p.members, user.uid] }
                    : p
            )
        );

        toast({ title: "Joined!", description: "You have successfully joined the project." });
    } catch (error) {
        console.error("Error joining project:", error);
        toast({ title: "Error", description: "Could not join the project.", variant: "destructive" });
    }
  };

  const handleLeaveProject = async (projectId: string) => {
    if (!user) return;
    try {
        const projectRef = doc(db, "projects", projectId);
        await updateDoc(projectRef, {
            members: arrayRemove(user.uid)
        });

        setProjects(prevProjects =>
            prevProjects.map(p =>
                p.id === projectId
                    ? { ...p, members: p.members.filter(m => m !== user.uid) }
                    : p
            )
        );

        toast({ title: "Left Project", description: "You have successfully left the project." });
    } catch (error) {
        console.error("Error leaving project:", error);
        toast({ title: "Error", description: "Could not leave the project.", variant: "destructive" });
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2">
            <Rocket className="h-8 w-8 animate-pulse text-primary" />
            <span className="text-xl font-semibold">Loading CollabCraft...</span>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <Card className="w-full max-w-md animate-in fade-in-50">
          <CardHeader>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <CardTitle className="mt-4 text-destructive">Firestore Connection Error</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>
              The app couldn't connect to the database. This is usually caused by
              restrictive Firestore security rules.
            </p>
            <p className="text-sm text-muted-foreground">
              Please follow the instructions provided in the chat to update your
              security rules in the Firebase Console.
            </p>
            <div className="rounded-md bg-muted p-3 text-left text-xs text-muted-foreground">
              <p className="font-semibold">Error Details:</p>
              <p className="font-mono">{authError.message}</p>
            </div>
          </CardContent>
          <CardFooter className="flex-col gap-4">
            <Button onClick={() => window.location.reload()} className="w-full">
              Retry Connection
            </Button>
            <p className="text-xs text-muted-foreground">
              (After you've updated the security rules)
            </p>
          </CardFooter>
        </Card>
      </div>
    );
  }

  if (!user) {
    return null; // Redirect is happening in the effect
  }

  if (!userData?.interests || userData.interests.length === 0) {
    return <InterestSelector onSave={refreshUserData} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto p-4 md:p-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold font-headline">Your Project Dashboard</h1>
            <p className="text-muted-foreground">Here are some project ideas based on your interests. Join one or generate new ones!</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/project/new" passHref>
              <Button variant="outline">
                <PlusCircle className="mr-2 h-4 w-4" />
                Create Project
              </Button>
            </Link>
            <Button onClick={handleGenerateIdeas} disabled={isGenerating}>
              <Lightbulb className={`mr-2 h-4 w-4 ${isGenerating ? 'animate-pulse' : ''}`} />
              {isGenerating ? 'Generating...' : 'Generate New Ideas'}
            </Button>
          </div>
        </div>
        
        {loadingProjects ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i}>
                <Skeleton className="aspect-video w-full" />
                <CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader>
                <CardContent className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
                <CardFooter><Skeleton className="h-10 w-28 ml-auto" /></CardFooter>
              </Card>
            ))}
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in-50">
            {projects.map(project => (
              <ProjectIdeaCard 
                key={project.id} 
                project={project} 
                onJoin={handleJoinProject} 
                onLeave={handleLeaveProject}
                currentUserId={user.uid} 
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 border-2 border-dashed rounded-lg mt-8 bg-card">
            <Lightbulb className="mx-auto h-12 w-12 text-muted-foreground" />
            <h2 className="mt-4 text-xl font-semibold">No Projects Yet</h2>
            <p className="text-muted-foreground mt-2">Click the button above to generate your first project ideas!</p>
             <Button onClick={handleGenerateIdeas} disabled={isGenerating} className="mt-4">
                <Lightbulb className={`mr-2 h-4 w-4 ${isGenerating ? 'animate-pulse' : ''}`} />
                {isGenerating ? 'Generating...' : 'Generate Ideas'}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
