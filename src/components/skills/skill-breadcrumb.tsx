import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ROUTES } from "@/constants/routes";

interface SkillBreadcrumbProps {
  /** Trail after "skills"; the item without `href` is the current page. */
  items: { href?: string; label: string }[];
}

export const SkillBreadcrumb = ({ items }: SkillBreadcrumbProps) => (
  <Breadcrumb>
    <BreadcrumbList>
      <BreadcrumbItem>
        <BreadcrumbLink href={ROUTES.SKILLS}>skills</BreadcrumbLink>
      </BreadcrumbItem>
      {items.map((item) => (
        <Fragment key={item.href ?? "page"}>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            {item.href ? (
              <BreadcrumbLink href={item.href}>{item.label}</BreadcrumbLink>
            ) : (
              <BreadcrumbPage>{item.label}</BreadcrumbPage>
            )}
          </BreadcrumbItem>
        </Fragment>
      ))}
    </BreadcrumbList>
  </Breadcrumb>
);
