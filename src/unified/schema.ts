import { z } from "zod";

/**
 * The unified employee schema.
 *
 * Every provider adapter must transform its raw data into this shape.
 * This is the contract our API consumers depend on — regardless of
 * whether the data came from BambooHR, Personio, or Workday.
 */

export const EmploymentType = z.enum([
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
]);

export const EmploymentStatus = z.enum([
  "ACTIVE",
  "INACTIVE",
  "TERMINATED",
]);

export const UnifiedEmployeeSchema = z.object({
  remote_id: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  email: z.string().email(),
  job_title: z.string().nullable(),
  department: z.string().nullable(),
  employment_type: EmploymentType.nullable(),
  employment_status: EmploymentStatus.nullable(),
  start_date: z.string().datetime().nullable(),
  termination_date: z.string().datetime().nullable(),
  manager_id: z.string().nullable(),
  work_location: z.string().nullable(),
});

export type UnifiedEmployee = z.infer<typeof UnifiedEmployeeSchema>;

/**
 * Provider interface — every HR provider adapter must implement this.
 * Adding a new provider means implementing these three methods.
 */
export interface HRProvider {
  readonly name: string;
  fetchEmployees(connectionId: string): Promise<UnifiedEmployee[]>;
  fetchEmployee(connectionId: string, remoteId: string): Promise<UnifiedEmployee | null>;
}

/**
 * API response envelope — consistent shape for all endpoints
 */
export const ApiResponseSchema = z.object({
  status: z.enum(["success", "error"]),
  data: z.any(),
  meta: z
    .object({
      provider: z.string().optional(),
      count: z.number().optional(),
      synced_at: z.string().datetime().optional(),
    })
    .optional(),
});

export type ApiResponse<T> = {
  status: "success" | "error";
  data: T;
  meta?: {
    provider?: string;
    count?: number;
    synced_at?: string;
  };
};
