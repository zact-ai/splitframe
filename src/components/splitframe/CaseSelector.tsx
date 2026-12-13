import { caseIds, caseLabels, type CaseId } from "@/lib/cases";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function CaseSelector({
  value,
  onChange,
}: {
  value: CaseId | null;
  onChange: (id: CaseId) => void;
}) {
  return (
    <div className="min-w-0 w-[calc(100%-6.5rem)] sm:w-auto">
      <p className="sr-only">Evidence library · submitted Gemma first run leads</p>
      <Select
        value={value ?? ""}
        onValueChange={(next) => {
          const id = caseIds.find((id) => id === next);
          if (id) onChange(id);
        }}
      >
        <SelectTrigger
          aria-label="Evidence case"
          className="h-10 w-full rounded-full border-border bg-surface-2 px-4 text-sm shadow-none sm:w-[340px]"
        >
          <SelectValue placeholder="Local file · choose built-in evidence" />
        </SelectTrigger>
        <SelectContent className="case-menu max-w-[calc(100vw-2rem)] rounded-xl border-border bg-surface p-1">
          <SelectGroup>
            <SelectLabel className="text-xs text-signal">Primary · opt-gemma</SelectLabel>
            {["gemma-first", "gemma"].map((id) => (
              <SelectItem
                key={id}
                value={id}
                className="min-h-11 rounded-lg focus:bg-signal/10 focus:text-foreground"
              >
                {caseLabels[id as CaseId]}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel className="text-xs text-muted-foreground">
              Public submissions · separate model tracks
            </SelectLabel>
            {caseIds
              .filter((id) => id !== "gemma" && id !== "gemma-first" && id !== "example")
              .map((id) => (
                <SelectItem
                  key={id}
                  value={id}
                  className="min-h-11 rounded-lg focus:bg-signal/10 focus:text-foreground"
                >
                  {caseLabels[id]}
                </SelectItem>
              ))}
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel className="text-xs text-accent">
              Fabricated UI data · not benchmark evidence
            </SelectLabel>
            <SelectItem
              value="example"
              className="min-h-11 rounded-lg focus:bg-accent/10 focus:text-foreground"
            >
              Synthetic stress test
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
