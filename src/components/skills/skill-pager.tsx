import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { skillHref } from "@/lib/skills";
import type { SkillEntry } from "@/lib/skills";

interface SkillPagerProps {
  next?: SkillEntry;
  previous?: SkillEntry;
}

interface PagerButtonProps {
  entry?: SkillEntry;
  icon: LucideIcon;
  label: string;
}

const PagerButton = ({ entry, icon: Icon, label }: PagerButtonProps) =>
  entry ? (
    <Button
      variant="ghost"
      size="icon-sm"
      nativeButton={false}
      render={<a href={skillHref(entry.id)} />}
      aria-label={`${label}: ${entry.data.name}`}
      title={entry.data.name}
    >
      <Icon aria-hidden="true" />
    </Button>
  ) : (
    <Button variant="ghost" size="icon-sm" disabled aria-label={label}>
      <Icon aria-hidden="true" />
    </Button>
  );

export const SkillPager = ({ next, previous }: SkillPagerProps) => (
  // Top-aligned with a nudge so the arrows sit on the title's x-height
  // center, and stay on its first line when a long name wraps.
  <div className="text-muted-foreground mt-0.5 flex shrink-0 items-start">
    <PagerButton entry={previous} icon={ArrowLeftIcon} label="Previous skill" />
    <PagerButton entry={next} icon={ArrowRightIcon} label="Next skill" />
  </div>
);
