import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Keep the existing themed select behaviour across editor panels. */
export function EditorSelect({ label, value, options, onChange, disabled }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean | undefined }) {
  return <Select value={value} onValueChange={onChange} disabled={disabled ?? false}>
    <SelectTrigger aria-label={label} className="mt-1 bg-muted text-xs"><SelectValue /></SelectTrigger>
    <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
  </Select>;
}