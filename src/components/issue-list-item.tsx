import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { UTM_PARAMS } from "@/constants/site";
import type { GitHubIssue } from "@/lib/github";
import { addQueryParams } from "@/lib/url";

interface IssueListItemProps {
  issue: GitHubIssue;
}

const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const IssueListItem = ({ issue }: IssueListItemProps) => (
  <Item
    size="compact"
    render={
      <a target="_blank" href={addQueryParams(issue.html_url, UTM_PARAMS)} />
    }
  >
    <ItemContent>
      <ItemTitle>
        #{issue.number} {issue.title}
      </ItemTitle>
      {issue.labels.length > 0 && (
        <span className="flex flex-wrap items-center gap-1.5">
          {issue.labels.map((label) => (
            <Badge key={label.name} variant="secondary">
              {label.name}
            </Badge>
          ))}
        </span>
      )}
      <ItemDescription>
        opened {formatDate(issue.created_at)} · {issue.comments} comment
        {issue.comments === 1 ? "" : "s"}
      </ItemDescription>
    </ItemContent>
  </Item>
);
