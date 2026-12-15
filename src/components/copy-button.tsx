import { CircleCheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

interface CopyButtonProps {
  /** Visible text beside the icon; icon-only without it. */
  children?: ReactNode;
  /** Accessible name while not copied, e.g. "Copy install command". */
  label: string;
  value: string;
  variant?: "ghost" | "outline";
}

export const CopyButton = ({
  children,
  label,
  value,
  variant = "ghost",
}: CopyButtonProps) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <>
      <Button
        variant={variant}
        size={children ? "sm" : "icon-sm"}
        aria-label={copied ? "Copied" : label}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        }}
      >
        {copied ? (
          <CircleCheckIcon className="text-primary" aria-hidden="true" />
        ) : (
          <CopyIcon aria-hidden="true" />
        )}
        {children}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </>
  );
};
