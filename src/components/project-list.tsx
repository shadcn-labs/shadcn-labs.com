"use client";

import { useState } from "react";

import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PROJECTS } from "@/constants/projects";
import type { ProjectCategory } from "@/constants/projects";
import { UTM_PARAMS } from "@/constants/site";
import { addQueryParams } from "@/lib/url";

export const ProjectList = () => {
  const [filter, setFilter] = useState<ProjectCategory | "all">("all");

  const counts = {
    all: PROJECTS.length,
    apps: PROJECTS.filter((p) => p.category === "apps").length,
    ports: PROJECTS.filter((p) => p.category === "ports").length,
    registries: PROJECTS.filter((p) => p.category === "registries").length,
    skills: PROJECTS.filter((p) => p.category === "skills").length,
    templates: PROJECTS.filter((p) => p.category === "templates").length,
  };

  const filteredProjects =
    filter === "all" ? PROJECTS : PROJECTS.filter((p) => p.category === filter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2>
          <a href="#projects" className="view-container-title">
            Projects
          </a>
        </h2>
        <Select
          value={filter}
          onValueChange={(next) => {
            if (next !== null) {
              setFilter(next);
            }
          }}
        >
          <SelectTrigger
            size="sm"
            className="text-muted-foreground hover:text-foreground border-none bg-transparent transition-colors dark:bg-transparent dark:hover:bg-transparent"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="min-w-[140px]">
            <SelectGroup>
              <SelectItem value="all">
                all{" "}
                <span className="text-muted-foreground ml-1">{counts.all}</span>
              </SelectItem>
              <SelectItem value="registries">
                registries{" "}
                <span className="text-muted-foreground ml-1">
                  {counts.registries}
                </span>
              </SelectItem>
              <SelectItem value="templates">
                templates{" "}
                <span className="text-muted-foreground ml-1">
                  {counts.templates}
                </span>
              </SelectItem>
              <SelectItem value="ports">
                ports{" "}
                <span className="text-muted-foreground ml-1">
                  {counts.ports}
                </span>
              </SelectItem>
              <SelectItem value="skills">
                skills{" "}
                <span className="text-muted-foreground ml-1">
                  {counts.skills}
                </span>
              </SelectItem>
              <SelectItem value="apps">
                apps{" "}
                <span className="text-muted-foreground ml-1">
                  {counts.apps}
                </span>
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <ItemGroup className="-mx-2 w-auto gap-1">
        {filteredProjects.map((project) => (
          <Item
            key={project.name}
            size="compact"
            render={
              project.route ? (
                <a href={project.route} />
              ) : (
                <a
                  target="_blank"
                  href={addQueryParams(project.url, UTM_PARAMS)}
                />
              )
            }
          >
            <ItemContent>
              <ItemTitle>
                {project.name}
                {/* Compact titles are display: block (unclamped), so the gif
                flows inline; preflight makes images block by default. */}
                {project.isNew ? (
                  <img
                    src="/new.gif"
                    alt="new"
                    className="ml-2 inline h-6 w-auto align-middle"
                  />
                ) : null}
              </ItemTitle>
              <ItemDescription>{project.description}</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </div>
  );
};
