"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, collection, query, where, getDocs, documentId } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/components/auth-provider';
import { Header } from '@/components/header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Users, FolderKanban, AlertCircle } from 'lucide-react';
import type { Project, UserProfile } from '@/lib/types';

export default function ProjectPage() {
  const { id: projectId } = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    
    if (typeof projectId !== 'string') {
      setError("Invalid project ID.");
      setLoading(false);
      return;
    }

    const fetchProjectData = async () => {
      setLoading(true);
      setError(null);
      try {
        const projectRef = doc(db, 'projects', projectId);
        const projectSnap = await getDoc(projectRef);

        if (!projectSnap.exists()) {
          setError('Project not found.');
          setProject(null);
          setLoading(false);
          return;
        }

        const projectData = { id: projectSnap.id, ...projectSnap.data() } as Project;
        setProject(projectData);

        if (projectData.members && projectData.members.length > 0) {
          // Firestore 'in' query is limited to 30 items. For more members, batching would be needed.
          const usersRef = collection(db, 'users');
          const q = query(usersRef, where(documentId(), 'in', projectData.members));
          const querySnapshot = await getDocs(q);
          const memberProfiles: UserProfile[] = [];
          querySnapshot.forEach((doc) => {
            const data = doc.data();
            memberProfiles.push({
              uid: doc.id,
              displayName: data.displayName ?? null,
              email: data.email ?? null,
              photoURL: data.photoURL ?? null,
            });
          });
          setMembers(memberProfiles);
        }

      } catch (err) {
        console.error("Error fetching project data:", err);
        setError('Failed to load project details.');
      } finally {
        setLoading(false);
      }
    };

    fetchProjectData();
  }, [projectId, user, authLoading, router]);

  const renderLoading = () => (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2 mt-2" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-7 w-1/3" />
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-4 p-2 rounded-md border">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
  
  const renderError = () => (
    <Card className="text-center p-8">
        <AlertCircle className="mx-auto h-12 w-12 text-destructive mb-4" />
        <CardTitle className="text-xl text-destructive">{error}</CardTitle>
        <CardDescription className="mt-2">
            The project you're looking for might have been removed or the link is incorrect.
        </CardDescription>
        <Button onClick={() => router.push('/')} className="mt-6">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
        </Button>
    </Card>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto p-4 md:p-8">
        <Button variant="ghost" onClick={() => router.push('/')} className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>

        {loading ? renderLoading() : error ? renderError() : project && (
          <div className="space-y-8 animate-in fade-in-50">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="flex-shrink-0 bg-primary/10 text-primary p-3 rounded-lg">
                        <FolderKanban className="h-6 w-6" />
                    </div>
                    <div>
                        <CardTitle className="text-3xl font-headline">{project.title}</CardTitle>
                        <CardDescription className="mt-1">
                            A collaborative project space.
                        </CardDescription>
                    </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                    <h3 className="font-semibold mb-2 text-muted-foreground">Description</h3>
                    <p className="text-foreground/80">{project.description}</p>
                </div>
                 <div>
                    <h3 className="font-semibold mb-3 text-muted-foreground">Technologies</h3>
                    <div className="flex flex-wrap gap-2">
                    {project.interests.map(interest => (
                        <Badge key={interest} variant="secondary" className="text-sm py-1 px-3">
                        {interest}
                        </Badge>
                    ))}
                    </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-6 w-6 text-muted-foreground" />
                  <span>Members ({members.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {members.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {members.map(member => (
                      <div key={member.uid} className="flex items-center gap-4 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                        <Avatar>
                          <AvatarImage src={member.photoURL ?? ''} alt={member.displayName ?? 'User'} />
                          <AvatarFallback>{member.displayName?.charAt(0).toUpperCase() ?? 'U'}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold">{member.displayName}</p>
                          <p className="text-xs text-muted-foreground">{member.email}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                    <p className="text-muted-foreground">No members have joined yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
