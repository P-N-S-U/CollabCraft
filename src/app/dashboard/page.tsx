
"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/auth-provider';
import ProjectIdeaCard from '@/components/project-idea-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase/client';
import { collection, getDocs, query, where, doc, updateDoc, arrayRemove } from 'firebase/firestore';
import { Header } from '@/components/header';
import { User, ListChecks, Briefcase, Rocket, Edit, ArrowLeft } from 'lucide-react';
import { Card, CardHeader, CardContent, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Project } from '@/lib/types';
import InterestSelector from '@/components/interest-selector';

export default function DashboardPage() {
  const router = useRouter();
  const { user, userData, loading: authLoading, refreshUserData } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [isEditingInterests, setIsEditingInterests] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      fetchJoinedProjects();
    }
  }, [user]);
  
  const fetchJoinedProjects = async () => {
    if (!user) return;
    setLoadingProjects(true);
    try {
      const q = query(
        collection(db, "projects"), 
        where("members", "array-contains", user.uid)
      );
      const querySnapshot = await getDocs(q);
      const fetchedProjects: Project[] = [];
      querySnapshot.forEach((doc) => {
        fetchedProjects.push({ id: doc.id, ...doc.data() } as Project);
      });
      setProjects(fetchedProjects);
    } catch (error) {
      console.error("Error fetching projects: ", error);
      toast({ variant: "destructive", title: "Error", description: "Could not fetch your projects." });
    } finally {
      setLoadingProjects(false);
    }
  };

  const handleJoinProject = async (projectId: string) => {
    // This function is a prop for ProjectIdeaCard but won't be called on this page
    // as users can only "View" projects they have already joined.
  };

  const handleLeaveProject = async (projectId: string) => {
    if (!user) return;
    
    try {
      const projectRef = doc(db, "projects", projectId);
      await updateDoc(projectRef, {
        members: arrayRemove(user.uid)
      });

      setProjects(prevProjects => prevProjects.filter(p => p.id !== projectId));

      toast({ title: "Left Project", description: "You have successfully left the project." });
    } catch (error) {
      console.error("Error leaving project:", error);
      toast({ title: "Error", description: "Could not leave the project.", variant: "destructive" });
    }
  };

  const handleInterestsSaved = async () => {
    await refreshUserData();
    setIsEditingInterests(false);
  };

  if (authLoading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-2">
            <Rocket className="h-8 w-8 animate-pulse text-primary" />
            <span className="text-xl font-semibold">Loading Dashboard...</span>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <Header />
        <main className="flex-1 container mx-auto p-4 md:p-8">
            <div className="mb-8">
                <Skeleton className="h-9 w-1/2" />
                <Skeleton className="h-5 w-1/3 mt-2" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                <div className="lg:col-span-1 space-y-8">
                    <Card>
                        <CardHeader>
                            <Skeleton className="h-7 w-1/2" />
                            <Skeleton className="h-4 w-3/4 mt-2" />
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-wrap gap-2">
                                <Skeleton className="h-7 w-20 rounded-full" />
                                <Skeleton className="h-7 w-24 rounded-full" />
                                <Skeleton className="h-7 w-16 rounded-full" />
                            </div>
                        </CardContent>
                    </Card>
                </div>
                <div className="lg:col-span-2">
                    <Skeleton className="h-8 w-1/4 mb-4" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {[...Array(2)].map((_, i) => (
                        <Card key={i}>
                          <CardHeader><Skeleton className="h-6 w-3/4" /></CardHeader>
                          <CardContent className="space-y-2">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-2/3" />
                          </CardContent>
                          <CardFooter><Skeleton className="h-10 w-28 ml-auto" /></CardFooter>
                        </Card>
                      ))}
                    </div>
                </div>
            </div>
        </main>
      </div>
    );
  }
  
  if (isEditingInterests) {
    return <InterestSelector initialInterests={userData.interests} onSave={handleInterestsSaved} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <main className="flex-1 container mx-auto p-4 md:p-8">
        <Button variant="ghost" onClick={() => router.push('/')} className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to All Projects
        </Button>
        <div className="mb-8">
            <h1 className="text-3xl font-bold font-headline flex items-center gap-3">
                <User className="h-8 w-8 text-primary" />
                <span>Your Dashboard</span>
            </h1>
            <p className="text-muted-foreground">An overview of your interests and projects.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-1 space-y-8">
                <Card>
                    <CardHeader>
                      <div className="flex justify-between items-center">
                        <CardTitle className="flex items-center gap-2">
                            <ListChecks />
                            My Interests
                        </CardTitle>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsEditingInterests(true)}>
                          <Edit className="h-4 w-4" />
                          <span className="sr-only">Edit Interests</span>
                        </Button>
                      </div>
                      <CardDescription>The technologies you're passionate about.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap gap-2">
                            {userData.interests && userData.interests.length > 0 ? (
                                userData.interests.map(interest => (
                                    <Badge key={interest} variant="secondary" className="text-sm py-1 px-3">
                                        {interest}
                                    </Badge>
                                ))
                            ) : (
                                <p className="text-sm text-muted-foreground">You haven't selected any interests yet.</p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="lg:col-span-2">
                <h2 className="text-2xl font-bold font-headline mb-4 flex items-center gap-3">
                    <Briefcase />
                    My Projects
                </h2>
                {loadingProjects ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[...Array(2)].map((_, i) => (
                      <Card key={i}>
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in-50">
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
                  <div className="text-center py-16 border-2 border-dashed rounded-lg bg-card">
                    <Briefcase className="mx-auto h-12 w-12 text-muted-foreground" />
                    <h2 className="mt-4 text-xl font-semibold">No Joined Projects</h2>
                    <p className="text-muted-foreground mt-2">You haven't joined any projects yet. Go to find some!</p>
                     <Button onClick={() => router.push('/')} className="mt-4">
                        Find Projects
                    </Button>
                  </div>
                )}
            </div>
        </div>
      </main>
    </div>
  );
}
