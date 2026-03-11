import { HRProvider, UnifiedEmployee } from "../unified/schema";

/**
 * Personio wraps every field in an { label, value } attribute object.
 * Employment type uses German terms. Dates are ISO strings.
 * This is a common pattern in European HRIS systems.
 */
interface PersonioAttribute<T> {
  label: string;
  value: T;
}

interface PersonioEmployee {
  id: PersonioAttribute<number>;
  first_name: PersonioAttribute<string>;
  last_name: PersonioAttribute<string>;
  email: PersonioAttribute<string>;
  position: PersonioAttribute<string>;
  department: PersonioAttribute<{ id: number; name: string }>;
  employment_type: PersonioAttribute<string>; // "internal", "external", "working_student"
  status: PersonioAttribute<string>; // "active", "inactive", "leave"
  hire_date: PersonioAttribute<string>;
  termination_date: PersonioAttribute<string | null>;
  supervisor: PersonioAttribute<{ id: number; name: string } | null>;
  office: PersonioAttribute<string>;
}

// Simulated Personio API responses
const PERSONIO_DATA: Record<string, PersonioEmployee[]> = {
  personio_globex: [
    {
      id: { label: "ID", value: 5001 },
      first_name: { label: "First name", value: "Sophie" },
      last_name: { label: "Last name", value: "Müller" },
      email: { label: "Email", value: "sophie.mueller@globex.de" },
      position: { label: "Position", value: "Head of Product" },
      department: { label: "Department", value: { id: 10, name: "Product" } },
      employment_type: { label: "Employment type", value: "internal" },
      status: { label: "Status", value: "active" },
      hire_date: { label: "Hire date", value: "2020-04-15" },
      termination_date: { label: "Termination date", value: null },
      supervisor: { label: "Supervisor", value: null },
      office: { label: "Office", value: "Berlin HQ" },
    },
    {
      id: { label: "ID", value: 5002 },
      first_name: { label: "First name", value: "Kai" },
      last_name: { label: "Last name", value: "Tanaka" },
      email: { label: "Email", value: "kai.tanaka@globex.de" },
      position: { label: "Position", value: "Full-Stack Engineer" },
      department: { label: "Department", value: { id: 20, name: "Engineering" } },
      employment_type: { label: "Employment type", value: "internal" },
      status: { label: "Status", value: "active" },
      hire_date: { label: "Hire date", value: "2022-09-01" },
      termination_date: { label: "Termination date", value: null },
      supervisor: { label: "Supervisor", value: { id: 5001, name: "Sophie Müller" } },
      office: { label: "Office", value: "Berlin HQ" },
    },
    {
      id: { label: "ID", value: 5003 },
      first_name: { label: "First name", value: "Priya" },
      last_name: { label: "Last name", value: "Sharma" },
      email: { label: "Email", value: "priya.sharma@globex.de" },
      position: { label: "Position", value: "Working Student — Data" },
      department: { label: "Department", value: { id: 20, name: "Engineering" } },
      employment_type: { label: "Employment type", value: "working_student" },
      status: { label: "Status", value: "active" },
      hire_date: { label: "Hire date", value: "2024-01-10" },
      termination_date: { label: "Termination date", value: null },
      supervisor: { label: "Supervisor", value: { id: 5002, name: "Kai Tanaka" } },
      office: { label: "Office", value: "Remote" },
    },
    {
      id: { label: "ID", value: 5004 },
      first_name: { label: "First name", value: "Jonas" },
      last_name: { label: "Last name", value: "Klein" },
      email: { label: "Email", value: "jonas.klein@globex.de" },
      position: { label: "Position", value: "DevOps Engineer" },
      department: { label: "Department", value: { id: 20, name: "Engineering" } },
      employment_type: { label: "Employment type", value: "external" },
      status: { label: "Status", value: "inactive" },
      hire_date: { label: "Hire date", value: "2023-03-01" },
      termination_date: { label: "Termination date", value: "2024-06-30" },
      supervisor: { label: "Supervisor", value: { id: 5001, name: "Sophie Müller" } },
      office: { label: "Office", value: "Berlin HQ" },
    },
  ],
};

function mapEmploymentType(
  personioType: string
): UnifiedEmployee["employment_type"] {
  const mapping: Record<string, UnifiedEmployee["employment_type"]> = {
    internal: "FULL_TIME",
    external: "CONTRACT",
    working_student: "INTERN",
  };
  return mapping[personioType] ?? null;
}

function mapEmploymentStatus(
  personioStatus: string
): UnifiedEmployee["employment_status"] {
  const mapping: Record<string, UnifiedEmployee["employment_status"]> = {
    active: "ACTIVE",
    inactive: "TERMINATED",
    leave: "INACTIVE",
  };
  return mapping[personioStatus] ?? null;
}

function toISODateTime(dateStr: string | null): string | null {
  if (!dateStr) return null;
  return new Date(dateStr).toISOString();
}

function transformEmployee(raw: PersonioEmployee): UnifiedEmployee {
  return {
    remote_id: String(raw.id.value),
    first_name: raw.first_name.value,
    last_name: raw.last_name.value,
    email: raw.email.value,
    job_title: raw.position.value || null,
    department: raw.department.value?.name || null,
    employment_type: mapEmploymentType(raw.employment_type.value),
    employment_status: mapEmploymentStatus(raw.status.value),
    start_date: toISODateTime(raw.hire_date.value),
    termination_date: toISODateTime(raw.termination_date.value),
    manager_id: raw.supervisor.value ? String(raw.supervisor.value.id) : null,
    work_location: raw.office.value || null,
  };
}

export const personioProvider: HRProvider = {
  name: "personio",

  async fetchEmployees(connectionId: string): Promise<UnifiedEmployee[]> {
    // In production, this would call the Personio REST API
    const raw = PERSONIO_DATA[connectionId] ?? [];
    return raw.map(transformEmployee);
  },

  async fetchEmployee(
    connectionId: string,
    remoteId: string
  ): Promise<UnifiedEmployee | null> {
    const raw = PERSONIO_DATA[connectionId]?.find(
      (e) => String(e.id.value) === remoteId
    );
    return raw ? transformEmployee(raw) : null;
  },
};
