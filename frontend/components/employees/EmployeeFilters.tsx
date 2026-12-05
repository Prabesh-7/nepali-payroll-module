import { Search } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EmploymentFilter, UserRole } from "@/lib/types/employee";

const employmentLabels: Record<EmploymentFilter, string> = {
  all: "All employment types",
  ssf: "SSF registered",
  non_ssf: "Non-SSF",
};

interface EmployeeFiltersProps {
  search: string;
  employmentFilter: EmploymentFilter;
  includeInactive: boolean;
  role: UserRole;
  onSearchChange: (value: string) => void;
  onEmploymentFilterChange: (value: EmploymentFilter) => void;
  onIncludeInactiveChange: (value: boolean) => void;
}

export default function EmployeeFilters({
  search,
  employmentFilter,
  includeInactive,
  role,
  onSearchChange,
  onEmploymentFilterChange,
  onIncludeInactiveChange,
}: EmployeeFiltersProps) {
  return (
    <div className="grid gap-3 border-b px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-6">
      <div className="relative min-w-0 flex-1 sm:max-w-md">
        <Search
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search name, employee ID or department"
          aria-label="Search employees"
          className="pl-9"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={employmentFilter}
          onValueChange={(value) =>
            onEmploymentFilterChange(value as EmploymentFilter)
          }
        >
          <SelectTrigger
            aria-label="Filter by employment type"
            className="w-full sm:w-48"
          >
            <SelectValue>{employmentLabels[employmentFilter]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All employment types</SelectItem>
            <SelectItem value="ssf">SSF registered</SelectItem>
            <SelectItem value="non_ssf">Non-SSF</SelectItem>
          </SelectContent>
        </Select>
        {role === "admin" && (
          <label className="flex min-h-9 cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
            <Checkbox
              checked={includeInactive}
              onCheckedChange={(checked) =>
                onIncludeInactiveChange(checked === true)
              }
            />
            Include inactive
          </label>
        )}
      </div>
    </div>
  );
}
