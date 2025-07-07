"use client";

import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, ArrowRight, Image as ImageIcon, MoreVertical } from 'lucide-react';
import type { Project } from '@/lib/types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';

type ProjectIdeaCardProps = {
  project: Project;
  onJoin: (projectId: string) => void;
  onLeave: (projectId: string) => void;
  currentUserId: string;
};

export default function ProjectIdeaCard({ project, onJoin, onLeave, currentUserId }: ProjectIdeaCardProps) {
  const router = useRouter();
  const hasJoined = project.members.includes(currentUserId) || project.ownerId === currentUserId;
  const membersCount = new Set([project.ownerId, ...project.members]).size;

  return (
    <Card className="flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 group">
      <div className="relative aspect-video bg-muted flex items-center justify-center overflow-hidden">
        {project.imageUrl ? (
          <img
            src={project.imageUrl}
            alt={project.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            data-ai-hint={project.interests.slice(0, 2).join(' ')}
          />
        ) : (
          <div className='flex flex-col items-center gap-2 text-muted-foreground'>
            <ImageIcon className="h-10 w-10" />
            <span className='text-xs font-semibold'>No Image</span>
          </div>
        )}
      </div>
      <CardHeader>
        <CardTitle className="font-headline">{project.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-grow">
        <CardDescription className="text-base line-clamp-3">{project.description}</CardDescription>
      </CardContent>
      <CardFooter className="flex justify-between items-center bg-muted/50 p-4 mt-auto">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>{membersCount} joined</span>
        </div>
        {hasJoined ? (
          <div className="flex items-center gap-1">
            <Button
              onClick={() => router.push(`/project/${project.id}`)}
              variant="secondary"
              size="sm"
            >
              View Project
              <ArrowRight className="mr-0 ml-2 h-4 w-4" />
            </Button>
            {project.ownerId !== currentUserId && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9">
                    <MoreVertical className="h-4 w-4" />
                    <span className="sr-only">More options</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onLeave(project.id)} className="text-destructive cursor-pointer">
                    Leave Project
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        ) : (
          <Button
            onClick={() => onJoin(project.id)}
            variant="default"
            size="sm"
          >
            Join Project
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
