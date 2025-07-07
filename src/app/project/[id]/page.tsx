"use client";

import { useEffect, useState, useTransition } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  documentId,
  addDoc,
  onSnapshot,
  orderBy,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/components/auth-provider';
import { Header } from '@/components/header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Users, FolderKanban, AlertCircle, ListTodo, Lightbulb, Plus } from 'lucide-react';
import type { Project, UserProfile, Task } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { generateProjectTasks } from '@/ai/flows/generate-project-tasks';
import { useToast } from '@/hooks/use-toast';

export default function ProjectPage() {
  const { id: projectId } = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [newTaskDescription, setNewTaskDescription] = useState('');
  
  const [suggestedTasks, setSuggestedTasks] = useState<string[]>([]);
  const [isGeneratingTasks, startTaskGeneration] = useTransition();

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
          const usersRef = collection(db, 'users');
          const q = query(usersRef, where(documentId(), 'in', projectData.members.slice(0, 30)));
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

  useEffect(() => {
    if (!projectId || typeof projectId !== 'string') return;

    const tasksRef = collection(db, 'projects', projectId, 'tasks');
    const q = query(tasksRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const fetchedTasks: Task[] = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            const createdAt = data.createdAt ? data.createdAt : serverTimestamp();
            fetchedTasks.push({ id: doc.id, ...data, createdAt } as Task);
        });
        setTasks(fetchedTasks);
        setLoadingTasks(false);
    }, (err) => {
        console.error("Error fetching tasks:", err);
        setError('Failed to load tasks.');
        setLoadingTasks(false);
    });

    return () => unsubscribe();
  }, [projectId]);

  const addTask = async (description: string) => {
    if (!description.trim() || !user || typeof projectId !== 'string') return;
    try {
      await addDoc(collection(db, 'projects', projectId, 'tasks'), {
        description: description,
        status: 'pending',
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
    } catch (err) {
      console.error("Error adding task:", err);
      toast({ title: "Error", description: "Failed to add task.", variant: "destructive" });
    }
  };

  const handleAddTaskFromForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await addTask(newTaskDescription);
    setNewTaskDescription('');
  };

  const handleAddSuggestedTask = async (description: string) => {
    await addTask(description);
    setSuggestedTasks(current => current.filter(t => t !== description));
  };

  const handleGenerateTasks = async () => {
    if (!project) return;
    startTaskGeneration(async () => {
      try {
        const result = await generateProjectTasks({
          projectTitle: project.title,
          projectDescription: project.description,
        });
        setSuggestedTasks(result.tasks);
      } catch (error) {
        console.error("Error generating tasks:", error);
        toast({
          title: "AI Error",
          description: "Failed to generate task ideas. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  const handleToggleTask = async (taskId: string, currentStatus: 'pending' | 'completed') => {
      if (typeof projectId !== 'string') return;
      try {
        const taskRef = doc(db, 'projects', projectId, 'tasks', taskId);
        const newStatus = currentStatus === 'pending' ? 'completed' : 'pending';
        await updateDoc(taskRef, { status: newStatus });
      } catch (err) {
        console.error("Error updating task status:", err);
      }
  };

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
       <Card>
        <CardHeader>
            <Skeleton className="h-7 w-1/4" />
        </CardHeader>
        <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <div className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded" /><Skeleton className="h-4 w-4/5" /></div>
            <div className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded" /><Skeleton className="h-4 w-3/5" /></div>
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lightbulb className="h-6 w-6 text-muted-foreground" />
                  <span>AI Task Assistant</span>
                </CardTitle>
                 <CardDescription>
                  Unsure where to start? Let AI generate some initial tasks for your project.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isGeneratingTasks ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Skeleton className="h-5 w-5 rounded-full animate-pulse" />
                    <p>Generating task ideas...</p>
                  </div>
                ) : suggestedTasks.length > 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium mb-2">Here are some suggestions:</p>
                    <ul className="space-y-2">
                      {suggestedTasks.map((task, index) => (
                        <li key={index} className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50">
                          <span className="text-sm flex-1">{task}</span>
                          <Button size="sm" variant="outline" onClick={() => handleAddSuggestedTask(task)}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add
                          </Button>
                        </li>
                      ))}
                    </ul>
                     <Button variant="ghost" size="sm" onClick={() => setSuggestedTasks([])} className="mt-2">Clear Suggestions</Button>
                  </div>
                ) : (
                   <Button onClick={handleGenerateTasks} disabled={isGeneratingTasks}>
                    <Lightbulb className={`mr-2 h-4 w-4 ${isGeneratingTasks ? 'animate-pulse' : ''}`} />
                    {isGeneratingTasks ? 'Generating...' : 'Generate Task Suggestions'}
                  </Button>
                )}
              </CardContent>
            </Card>


            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ListTodo className="h-6 w-6 text-muted-foreground" />
                  <span>Project Tasks</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddTaskFromForm} className="flex gap-2 mb-6">
                  <Input
                    placeholder="Add a new task manually..."
                    value={newTaskDescription}
                    onChange={(e) => setNewTaskDescription(e.target.value)}
                    disabled={loadingTasks}
                  />
                  <Button type="submit" disabled={!newTaskDescription.trim() || loadingTasks}>Add Task</Button>
                </form>
                
                {loadingTasks ? (
                  <div className="space-y-3">
                      <div className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded" /><Skeleton className="h-4 w-4/5" /></div>
                      <div className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded" /><Skeleton className="h-4 w-3/5" /></div>
                  </div>
                ) : tasks.length > 0 ? (
                  <div className="space-y-3">
                    {tasks.map(task => {
                      const creator = members.find(m => m.uid === task.createdBy);
                      return (
                        <div key={task.id} className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 transition-colors">
                          <Checkbox
                            id={`task-${task.id}`}
                            checked={task.status === 'completed'}
                            onCheckedChange={() => handleToggleTask(task.id, task.status)}
                          />
                          <label
                            htmlFor={`task-${task.id}`}
                            className={cn(
                              "flex-1 text-sm cursor-pointer",
                              task.status === 'completed' && 'line-through text-muted-foreground'
                            )}
                          >
                            {task.description}
                            {creator && <span className="text-xs text-muted-foreground ml-2">({creator.displayName})</span>}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-4">No tasks yet. Add one or generate them with AI!</p>
                )}
              </CardContent>
            </Card>

          </div>
        )}
      </main>
    </div>
  );
}
