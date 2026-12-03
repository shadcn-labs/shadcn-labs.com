import { CopyButton } from "@/components/copy-button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";

interface CommandBoxProps {
  command: string;
}

export const CommandBox = ({ command }: CommandBoxProps) => (
  <InputGroup className="h-10">
    <InputGroupInput
      readOnly
      value={command}
      aria-label="Install command"
      className="font-mono [font-variant-ligatures:none]"
    />
    <InputGroupAddon align="inline-end">
      <CopyButton value={command} label={`Copy ${command}`} />
    </InputGroupAddon>
  </InputGroup>
);
