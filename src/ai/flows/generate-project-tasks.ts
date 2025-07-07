'use server';
/**
 * @fileOverview Generates a list of initial tasks for a project.
 *
 * - generateProjectTasks - A function that generates project tasks.
 * - GenerateProjectTasksInput - The input type for the generateProjectTasks function.
 * - GenerateProjectTasksOutput - The return type for the generateProjectTasks function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateProjectTasksInputSchema = z.object({
  projectTitle: z.string().describe('The title of the project.'),
  projectDescription: z
    .string()
    .describe('The detailed description of the project.'),
});
export type GenerateProjectTasksInput = z.infer<
  typeof GenerateProjectTasksInputSchema
>;

const GenerateProjectTasksOutputSchema = z.object({
  tasks: z
    .array(z.string().describe('A single, actionable task for the project.'))
    .describe('A list of 5-7 initial, actionable tasks for the project.'),
});
export type GenerateProjectTasksOutput = z.infer<
  typeof GenerateProjectTasksOutputSchema
>;

export async function generateProjectTasks(
  input: GenerateProjectTasksInput
): Promise<GenerateProjectTasksOutput> {
  return generateProjectTasksFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateProjectTasksPrompt',
  input: {schema: GenerateProjectTasksInputSchema},
  output: {schema: GenerateProjectTasksOutputSchema},
  prompt: `You are an expert project manager. Based on the provided project title and description, generate a list of 5-7 actionable, bite-sized initial tasks to help a team get started. The tasks should be clear and concise.

Project Title: {{{projectTitle}}}
Project Description: {{{projectDescription}}}

Generate the list of tasks.`,
});

const generateProjectTasksFlow = ai.defineFlow(
  {
    name: 'generateProjectTasksFlow',
    inputSchema: GenerateProjectTasksInputSchema,
    outputSchema: GenerateProjectTasksOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
