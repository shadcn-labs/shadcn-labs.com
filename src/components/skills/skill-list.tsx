import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { skillHref } from "@/lib/skills";
import type { SkillEntry } from "@/lib/skills";

interface SkillListProps {
  skills: SkillEntry[];
}

export const SkillList = ({ skills }: SkillListProps) => (
  // Items pad themselves: the negative margin keeps titles on the heading's
  // text edge, w-auto lets the hover surface extend equally on both sides.
  <ItemGroup className="-mx-2 w-auto gap-1">
    {skills.map((skill) => (
      <Item
        key={skill.id}
        size="compact"
        render={<a href={skillHref(skill.id)} />}
      >
        <ItemContent>
          <ItemTitle>{skill.data.name}</ItemTitle>
          <ItemDescription>{skill.data.description}</ItemDescription>
        </ItemContent>
      </Item>
    ))}
  </ItemGroup>
);
