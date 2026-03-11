import { PrismaClient } from "@prisma/client";
import { getProvider } from "./providers";

const prisma = new PrismaClient();

/**
 * Seeds the database with demo connections and syncs employee data
 * from each mock provider. This demonstrates the full pipeline:
 *   1. Create a connection (customer connects their HRIS)
 *   2. Fetch data from the provider's API
 *   3. Normalize and store in our unified schema
 */
async function main() {
  console.log("Seeding database...\n");

  // Define demo connections (each represents a customer connecting their HRIS)
  const connections = [
    { provider: "bamboohr", externalId: "bamboo_acme", label: "Acme Corp via BambooHR" },
    { provider: "personio", externalId: "personio_globex", label: "Globex via Personio" },
    { provider: "workday", externalId: "workday_initech", label: "Initech via Workday" },
  ];

  for (const conn of connections) {
    console.log(`→ Creating connection: ${conn.label}`);

    // Upsert the connection
    const connection = await prisma.connection.upsert({
      where: {
        provider_externalId: {
          provider: conn.provider,
          externalId: conn.externalId,
        },
      },
      create: {
        provider: conn.provider,
        externalId: conn.externalId,
        status: "active",
      },
      update: {},
    });

    // Get the provider adapter and sync
    const provider = getProvider(conn.provider);
    if (!provider) {
      console.log(`  ✗ Unknown provider: ${conn.provider}`);
      continue;
    }

    const employees = await provider.fetchEmployees(conn.externalId);
    console.log(`  ↳ Found ${employees.length} employees, syncing...`);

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
    }

    // Update sync timestamp
    await prisma.connection.update({
      where: { id: connection.id },
      data: { lastSyncedAt: new Date() },
    });

    console.log(`  ✓ Synced ${employees.length} employees\n`);
  }

  // Print summary
  const totalEmployees = await prisma.employee.count();
  const totalConnections = await prisma.connection.count();
  console.log(`Done! ${totalConnections} connections, ${totalEmployees} employees in unified store.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
