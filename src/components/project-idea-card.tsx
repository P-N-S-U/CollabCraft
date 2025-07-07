"use client";

import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, ArrowRight, FolderKanban, Image as ImageIcon } from 'lucide-react';
import type { Project } from '@/lib/types';
import { Skeleton } from './ui/skeleton';

type ProjectIdeaCardProps = {
  project: Project;
  onJoin: (projectId: string) => void;
  currentUserId: string;
};

export default function ProjectIdeaCard({ project, onJoin, currentUserId }: ProjectIdeaCardProps) {
  const router = useRouter();
  const hasJoined = project.members.includes(currentUserId);

  return (
    <Card className="flex flex-col h-full overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 group">
      <div className="relative aspect-video bg-muted flex items-center justify-center overflow-hidden">
        {project.imageUrl ? (
          <img
            src={project.imageUrl}
            alt={project.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className='flex flex-col items-center gap-2 text-muted-foreground'>
            <ImageIcon className="h-10 w-10 animate-pulse" />
            <span className='text-xs font-semibold'>Generating Image...</span>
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
          <span>{project.members.length} joined</span>
        </div>
        <Button
          onClick={() => {
            if (hasJoined) {
              router.push(`/project/${project.id}`);
            } else {
              onJoin(project.id);
            }
          }}
          variant={hasJoined ? "secondary" : "default"}
          size="sm"
        >
          {hasJoined ? (
            <>
              View Project
              <ArrowRight className="mr-0 ml-2 h-4 w-4" />
            </>
          ) : (
            'Join Project'
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
