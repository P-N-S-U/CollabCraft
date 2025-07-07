"use client";

import { useEffect, useState, useTransition, useRef } from 'react';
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
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import { useAuth } from '@/components/auth-provider';
import { Header } from '@/components/header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Users, FolderKanban, AlertCircle, ListTodo, Lightbulb, Plus, MessageSquare, Send } from 'lucide-react';
import type { Project, UserProfile, Task, Message } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { generateProjectTasks } from '@/ai/flows/generate-project-tasks';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

export default function ProjectPage() {
  const { id: projectId } = useParams();
  const router = useRouter();
  const { user, userData, loading: authLoading } = useAuth();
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

  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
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

    // Use onSnapshot for real-time project updates (like when image URL is added)
    const projectRef = doc(db, 'projects', projectId);
    const unsubscribeProject = onSnapshot(projectRef, async (projectSnap) => {
      setLoading(true);
      setError(null);

      if (!projectSnap.exists()) {
        setError('Project not found.');
        setProject(null);
        setLoading(false);
        return;
      }

      const projectData = { id: projectSnap.id, ...projectSnap.data() } as Project;
      
      const allMembers = [projectData.ownerId, ...projectData.members];
      if (!allMembers.includes(user.uid)) {
          setError("You are not a member of this project.");
          setProject(null);
          setLoading(false);
          return;
      }

      setProject(projectData);

      // Fetch all unique member/owner profiles
      const memberIds = [...new Set(allMembers)];
      if (memberIds.length > 0) {
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where(documentId(), 'in', memberIds.slice(0, 30)));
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
      } else {
        setMembers([]);
      }
      setLoading(false);
    }, (err) => {
      console.error("Error fetching project data:", err);
      setError('Failed to load project details.');
      setLoading(false);
    });
    
    return () => unsubscribeProject();
  }, [projectId, user, authLoading, router]);

  useEffect(() => {
    if (!projectId || typeof projectId !== 'string') return;

    // Tasks listener
    const tasksRef = collection(db, 'projects', projectId, 'tasks');
    const tasksQuery = query(tasksRef, orderBy('createdAt', 'asc'));
    const unsubscribeTasks = onSnapshot(tasksQuery, (querySnapshot) => {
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

    // Messages listener
    const messagesRef = collection(db, 'projects', projectId, 'messages');
    const messagesQuery = query(messagesRef, orderBy('createdAt', 'asc'));
    const unsubscribeMessages = onSnapshot(messagesQuery, (querySnapshot) => {
        const fetchedMessages: Message[] = [];
        querySnapshot.forEach((doc) => {
            fetchedMessages.push({ id: doc.id, ...doc.data() } as Message);
        });
        setMessages(fetchedMessages);
        setLoadingMessages(false);
    }, (err) => {
        console.error("Error fetching messages:", err);
        setError('Failed to load messages.');
        setLoadingMessages(false);
    });

    return () => {
      unsubscribeTasks();
      unsubscribeMessages();
    };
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !userData || typeof projectId !== 'string') return;

    try {
      await addDoc(collection(db, 'projects', projectId, 'messages'), {
        text: newMessage,
        createdAt: serverTimestamp(),
        userId: user.uid,
        userDisplayName: userData.displayName ?? 'Anonymous',
        userPhotoURL: userData.photoURL ?? null,
      });
      setNewMessage('');
    } catch (err) {
      console.error("Error sending message:", err);
      toast({ title: "Error", description: "Failed to send message.", variant: "destructive" });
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
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-8">
        <Card>
          <Skeleton className="w-full aspect-video rounded-t-lg" />
          <CardHeader>
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2 mt-2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><Skeleton className="h-7 w-1/4" /></CardHeader>
          <CardContent className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <div className="flex items-center gap-3"><Skeleton className="h-5 w-5 rounded" /><Skeleton className="h-4 w-4/5" /></div>
          </CardContent>
        </Card>
      </div>
      <div className="lg:col-span-1 space-y-8">
        <Card>
          <CardHeader><Skeleton className="h-7 w-1/3" /></CardHeader>
          <CardContent><Skeleton className="h-10 w-full" /></CardContent>
        </Card>
        <Card>
          <CardHeader><Skeleton className="h-7 w-1/3" /></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
  
  const renderError = () => (
    <Card className="text-center p-8">
        <AlertCircle className="mx-auto h-12 w-12 text-destructive mb-4" />
        <CardTitle className="text-xl text-destructive">{error}</CardTitle>
        <CardDescription className="mt-2">
            The project you're looking for might have been removed, or you don't have access.
        </CardDescription>
        <Button onClick={() => router.push('/')} className="mt-6">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
        </Button>
    </Card>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header />
      <main className="flex-1 container mx-auto p-4 md:p-8">
        <Button variant="ghost" onClick={() => router.push('/')} className="mb-6">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to All Projects
        </Button>

        {loading ? renderLoading() : error ? renderError() : project && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start animate-in fade-in-50">
            
            {/* Main Content Column */}
            <div className="lg:col-span-2 space-y-8">
              <Card>
                {project.imageUrl && (
                  <div className="relative aspect-video w-full overflow-hidden rounded-t-lg bg-muted">
                    <img 
                      src={project.imageUrl} 
                      alt={project.title} 
                      className="h-full w-full object-cover" 
                      data-ai-hint={project.interests.slice(0, 2).join(' ')}
                    />
                  </div>
                )}
                <CardHeader>
                  <div className="flex items-center gap-4">
                      {!project.imageUrl && (
                        <div className="flex-shrink-0 bg-primary/10 text-primary p-3 rounded-lg">
                          <FolderKanban className="h-8 w-8" />
                        </div>
                      )}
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
                  <CardTitle className="flex items-center gap-3">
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

            {/* Sidebar Column */}
            <div className="lg:col-span-1 space-y-8">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <Users className="h-6 w-6 text-muted-foreground" />
                    <span>Members ({members.length})</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {members.length > 0 ? (
                    <div className="space-y-4">
                      {members.map(member => (
                        <div key={member.uid} className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarImage src={member.photoURL ?? ''} alt={member.displayName ?? 'User'} />
                            <AvatarFallback>{member.displayName?.charAt(0).toUpperCase() ?? 'U'}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-semibold text-sm">{member.displayName}</p>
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
              
              <Card className="flex flex-col h-[60vh]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
                    <MessageSquare className="h-6 w-6 text-muted-foreground" />
                    <span>Discussion</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto space-y-4 pr-3">
                  {loadingMessages ? (
                     <div className="space-y-4">
                        <div className="flex items-start gap-3">
                            <Skeleton className="h-9 w-9 rounded-full" />
                            <div className="space-y-2 flex-1"><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-4/5" /></div>
                        </div>
                        <div className="flex items-start gap-3">
                            <Skeleton className="h-9 w-9 rounded-full" />
                            <div className="space-y-2 flex-1"><Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-3/5" /></div>
                        </div>
                    </div>
                  ) : messages.length > 0 ? (
                    messages.map((message) => (
                      <div key={message.id} className="flex items-start gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={message.userPhotoURL ?? ''} alt={message.userDisplayName ?? 'User'} />
                          <AvatarFallback>{message.userDisplayName?.charAt(0).toUpperCase() ?? 'U'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-baseline gap-2">
                            <p className="font-semibold text-sm">{message.userDisplayName}</p>
                            <p className="text-xs text-muted-foreground">
                              {message.createdAt instanceof Timestamp 
                                ? formatDistanceToNow(message.createdAt.toDate(), { addSuffix: true })
                                : 'just now'}
                            </p>
                          </div>
                          <p className="text-sm text-foreground/90 whitespace-pre-wrap">{message.text}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-sm text-muted-foreground py-8">
                      No messages yet. Start the conversation!
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </CardContent>
                <CardFooter className="pt-4 border-t">
                  <form onSubmit={handleSendMessage} className="flex w-full gap-2">
                    <Textarea 
                      placeholder="Type your message..." 
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage(e);
                        }
                      }}
                      rows={1}
                      className="min-h-[2.5rem] max-h-24"
                      disabled={loadingMessages}
                    />
                    <Button type="submit" size="icon" disabled={!newMessage.trim() || loadingMessages}>
                        <Send className="h-4 w-4"/>
                        <span className="sr-only">Send</span>
                    </Button>
                  </form>
                </CardFooter>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3">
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
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
