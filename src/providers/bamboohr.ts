import { HRProvider, UnifiedEmployee } from "../unified/schema";

/**
 * BambooHR returns employee data in a flat structure with their own
 * field naming conventions. Fields like "hireDate" and "terminationDate"
 * use YYYY-MM-DD strings. Employment status is a free-text string.
 */
interface BambooHREmployee {
  id: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  jobTitle: string;
  department: string;
  employmentHistoryStatus: string; // "Full-Time", "Part-Time", "Terminated"
  hireDate: string; // "2023-06-15"
  terminationDate: string | null;
  supervisorId: string | null;
  location: string;
}

// Simulated BambooHR API responses (keyed by connectionId)
const BAMBOO_DATA: Record<string, BambooHREmployee[]> = {
  bamboo_acme: [
    {
      id: "bhr-101",
      firstName: "Anna",
      lastName: "Schmidt",
      workEmail: "anna.schmidt@acme.de",
      jobTitle: "Engineering Manager",
      department: "Engineering",
      employmentHistoryStatus: "Full-Time",
      hireDate: "2021-03-01",
      terminationDate: null,
      supervisorId: null,
      location: "Berlin, DE",
    },
    {
      id: "bhr-102",
      firstName: "Max",
      lastName: "Weber",
      workEmail: "max.weber@acme.de",
      jobTitle: "Senior Software Engineer",
      department: "Engineering",
      employmentHistoryStatus: "Full-Time",
      hireDate: "2022-01-15",
      terminationDate: null,
      supervisorId: "bhr-101",
      location: "Berlin, DE",
    },
    {
      id: "bhr-103",
      firstName: "Lisa",
      lastName: "Braun",
      workEmail: "lisa.braun@acme.de",
      jobTitle: "Product Designer",
      department: "Design",
      employmentHistoryStatus: "Part-Time",
      hireDate: "2023-06-01",
      terminationDate: null,
      supervisorId: "bhr-101",
      location: "Munich, DE",
    },
    {
      id: "bhr-104",
      firstName: "Tom",
      lastName: "Fischer",
      workEmail: "tom.fischer@acme.de",
      jobTitle: "Backend Developer",
      department: "Engineering",
      employmentHistoryStatus: "Terminated",
      hireDate: "2020-09-01",
      terminationDate: "2024-02-28",
      supervisorId: "bhr-101",
      location: "Berlin, DE",
    },
  ],
};

function mapEmploymentType(status: string): UnifiedEmployee["employment_type"] {
  const mapping: Record<string, UnifiedEmployee["employment_type"]> = {
    "Full-Time": "FULL_TIME",
    "Part-Time": "PART_TIME",
    "Contract": "CONTRACT",
    "Intern": "INTERN",
  };
  return mapping[status] ?? null;
}

function mapEmploymentStatus(status: string): UnifiedEmployee["employment_status"] {
  if (status === "Terminated") return "TERMINATED";
  return "ACTIVE";
}

function toISODateTime(dateStr: string | null): string | null {
  if (!dateStr) return null;
  return new Date(dateStr).toISOString();
}

function transformEmployee(raw: BambooHREmployee): UnifiedEmployee {
  return {
    remote_id: raw.id,
    first_name: raw.firstName,
    last_name: raw.lastName,
    email: raw.workEmail,
    job_title: raw.jobTitle || null,
    department: raw.department || null,
    employment_type: mapEmploymentType(raw.employmentHistoryStatus),
    employment_status: mapEmploymentStatus(raw.employmentHistoryStatus),
    start_date: toISODateTime(raw.hireDate),
    termination_date: toISODateTime(raw.terminationDate),
    manager_id: raw.supervisorId,
    work_location: raw.location || null,
  };
}

export const bambooHRProvider: HRProvider = {
  name: "bamboohr",

  async fetchEmployees(connectionId: string): Promise<UnifiedEmployee[]> {
    // In production, this would call the BambooHR REST API
    const raw = BAMBOO_DATA[connectionId] ?? [];
    return raw.map(transformEmployee);
  },

  async fetchEmployee(
    connectionId: string,
    remoteId: string
  ): Promise<UnifiedEmployee | null> {
    const raw = BAMBOO_DATA[connectionId]?.find((e) => e.id === remoteId);
    return raw ? transformEmployee(raw) : null;
  },
};
