import { Router, Request, Response } from "express";
import { PrismaClient } from "@prisma/client";
import { getProvider, getProviderNames } from "../providers";
import { ApiResponse, UnifiedEmployee } from "../unified/schema";

const router = Router();
const prisma = new PrismaClient();

/**
 * GET /api/v1/employees
 *
 * Returns all employees across all connected providers in a unified format.
 * Supports filtering by provider and employment status.
 *
 * Query params:
 *   - provider: Filter by provider name (e.g., "bamboohr", "personio")
 *   - status: Filter by employment status ("ACTIVE", "TERMINATED", etc.)
 *   - cursor: Pagination cursor (employee ID)
 *   - limit: Number of results (default 50, max 200)
 */
router.get("/", async (req: Request, res: Response) => {
  try {
    const {
      provider,
      status,
      cursor,
      limit: limitStr,
    } = req.query as Record<string, string | undefined>;

    const limit = Math.min(parseInt(limitStr ?? "50", 10), 200);

    const where: Record<string, unknown> = {};
    if (provider) where.provider = provider;
    if (status) where.employmentStatus = status;

    const employees = await prisma.employee.findMany({
      where,
      take: limit,
      ...(cursor && {
        skip: 1,
        cursor: { id: cursor },
      }),
      orderBy: { createdAt: "desc" },
    });

    const response: ApiResponse<object[]> = {
      status: "success",
      data: employees.map(formatEmployee),
      meta: {
        count: employees.length,
        ...(provider && { provider }),
      },
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching employees:", error);
    res.status(500).json({
      status: "error",
      data: { message: "Internal server error" },
    });
  }
});

/**
 * GET /api/v1/employees/:id
 *
 * Returns a single employee by their unified ID.
 */
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
    });

    if (!employee) {
      res.status(404).json({
        status: "error",
        data: { message: `Employee ${req.params.id} not found` },
      });
      return;
    }

    const response: ApiResponse<object> = {
      status: "success",
      data: formatEmployee(employee),
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching employee:", error);
    res.status(500).json({
      status: "error",
      data: { message: "Internal server error" },
    });
  }
});

/**
 * POST /api/v1/connections/:connectionId/sync
 *
 * Triggers a sync for a specific connection, pulling fresh data from
 * the provider and upserting it into the unified store.
 */
router.post(
  "/connections/:connectionId/sync",
  async (req: Request, res: Response) => {
    try {
      const { connectionId } = req.params;

      const connection = await prisma.connection.findUnique({
        where: { id: connectionId },
      });

      if (!connection) {
        res.status(404).json({
          status: "error",
          data: { message: `Connection ${connectionId} not found` },
        });
        return;
      }

      const provider = getProvider(connection.provider);
      if (!provider) {
        res.status(400).json({
          status: "error",
          data: { message: `Unknown provider: ${connection.provider}` },
        });
        return;
      }

      // Fetch employees from the provider
      const employees = await provider.fetchEmployees(connection.externalId);

      // Upsert each employee into the unified store
      let synced = 0;
      for (const emp of employees) {
        await prisma.employee.upsert({
          where: {
            provider_remoteId: {
              provider: provider.name,
              remoteId: emp.remote_id,
            },
          },
          create: {
            remoteId: emp.remote_id,
            provider: provider.name,
            firstName: emp.first_name,
            lastName: emp.last_name,
            email: emp.email,
            jobTitle: emp.job_title,
            department: emp.department,
            employmentType: emp.employment_type,
            employmentStatus: emp.employment_status,
            startDate: emp.start_date ? new Date(emp.start_date) : null,
            terminationDate: emp.termination_date
              ? new Date(emp.termination_date)
              : null,
            managerId: emp.manager_id,
            workLocation: emp.work_location,
            rawData: JSON.stringify(emp),
            connectionId: connection.id,
          },
          update: {
            firstName: emp.first_name,
            lastName: emp.last_name,
            email: emp.email,
            jobTitle: emp.job_title,
            department: emp.department,
            employmentType: emp.employment_type,
            employmentStatus: emp.employment_status,
            startDate: emp.start_date ? new Date(emp.start_date) : null,
            terminationDate: emp.termination_date
              ? new Date(emp.termination_date)
              : null,
            managerId: emp.manager_id,
            workLocation: emp.work_location,
            rawData: JSON.stringify(emp),
          },
        });
        synced++;
      }

      // Update connection sync timestamp
      await prisma.connection.update({
        where: { id: connectionId },
        data: { lastSyncedAt: new Date() },
      });

      const response: ApiResponse<object> = {
        status: "success",
        data: {
          message: `Synced ${synced} employees from ${connection.provider}`,
          synced_count: synced,
        },
        meta: {
          provider: connection.provider,
          synced_at: new Date().toISOString(),
        },
      };

      res.json(response);
    } catch (error) {
      console.error("Error syncing connection:", error);
      res.status(500).json({
        status: "error",
        data: { message: "Internal server error" },
      });
    }
  }
);

/**
 * GET /api/v1/providers
 *
 * Lists all available provider integrations.
 */
router.get("/providers/list", async (_req: Request, res: Response) => {
  res.json({
    status: "success",
    data: getProviderNames().map((name) => ({ name, status: "available" })),
  });
});

/**
 * GET /api/v1/connections
 *
 * Lists all active connections.
 */
router.get("/connections/list", async (_req: Request, res: Response) => {
  try {
    const connections = await prisma.connection.findMany({
      include: { _count: { select: { employees: true } } },
    });

    res.json({
      status: "success",
      data: connections.map((c: any) => ({
        id: c.id,
        provider: c.provider,
        status: c.status,
        employee_count: c._count.employees,
        last_synced_at: c.lastSyncedAt?.toISOString() ?? null,
        created_at: c.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Error listing connections:", error);
    res.status(500).json({
      status: "error",
      data: { message: "Internal server error" },
    });
  }
});

// Format a Prisma employee record into the API response shape
function formatEmployee(employee: {
  id: string;
  remoteId: string;
  provider: string;
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string | null;
  department: string | null;
  employmentType: string | null;
  employmentStatus: string | null;
  startDate: Date | null;
  terminationDate: Date | null;
  managerId: string | null;
  workLocation: string | null;
  connectionId: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: employee.id,
    remote_id: employee.remoteId,
    provider: employee.provider,
    first_name: employee.firstName,
    last_name: employee.lastName,
    email: employee.email,
    job_title: employee.jobTitle,
    department: employee.department,
    employment_type: employee.employmentType,
    employment_status: employee.employmentStatus,
    start_date: employee.startDate?.toISOString() ?? null,
    termination_date: employee.terminationDate?.toISOString() ?? null,
    manager_id: employee.managerId,
    work_location: employee.workLocation,
    connection_id: employee.connectionId,
    created_at: employee.createdAt.toISOString(),
    updated_at: employee.updatedAt.toISOString(),
  };
}

export default router;
