"use client";

import Link from "next/link";
import { ArrowUpRight, Clapperboard, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ProjectEntry } from "@/content/site";

const PROJECT_ICONS = [Send, Clapperboard];

export function ProjectCards({ projects }: { projects: ProjectEntry[] }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {projects.map((project, index) => {
        const Icon = PROJECT_ICONS[index % PROJECT_ICONS.length];
        return (
          <li key={project.name} className="min-w-0">
            <Card className="h-full gap-5 bg-secondary-background/55 py-7 sm:py-8">
              <CardHeader className="flex flex-row items-center justify-between gap-4 px-7 sm:px-8">
                <CardTitle>
                  <h3 className="text-2xl font-medium">{project.name}</h3>
                </CardTitle>
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-main"
                >
                  <Icon className="size-5" strokeWidth={2} />
                </span>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-5 px-7 sm:px-8">
                <p className="text-muted">{project.summary}</p>
                <ul aria-label="Stack" className="flex flex-wrap gap-2">
                  {project.stack.split(", ").map((tool) => (
                    <li key={tool}>
                      <Badge variant="neutral">{tool}</Badge>
                    </li>
                  ))}
                </ul>
                {project.href && project.linkLabel && (
                  <div className="mt-auto pt-2">
                    <Link href={project.href} className={buttonVariants({ variant: "default" })}>
                      <span>{project.linkLabel}</span>
                      <ArrowUpRight strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
