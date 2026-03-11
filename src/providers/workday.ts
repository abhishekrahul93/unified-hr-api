import { HRProvider, UnifiedEmployee } from "../unified/schema";

/**
 * Workday uses a deeply nested, enterprise-style structure with
 * references (WIDs), separate name components, and nested objects
 * for everything. This is typical of SOAP-to-REST migrations.
 */
interface WorkdayWorker {
  Worker_Reference: {
    WID: string;
    ID: { type: string; value: string }[];
  };
  Worker_Data: {
    Personal_Data: {
      Name_Data: {
        Legal_Name_Data: {
          Name_Detail_Data: {
            First_Name: string;
            Last_Name: string;
          };
        };
      };
      Contact_Data: {
        Email_Address_Data: {
          Email_Address: string;
          Usage_Data: { Public: boolean };
        }[];
      };
    };
    Employment_Data: {
      Worker_Job_Data: {
        Position_Data: {
          Business_Title: string;
          Job_Profile_Summary_Data: {
            Management_Level: string;
          };
        };
        Organization_Data: {
          name: string;
          type: string;
        };
      };
      Worker_Status_Data: {
        Active: boolean;
        Hire_Date: string;
        Termination_Date: string | null;
        Employee_Type: string; // "Regular", "Temporary", "Contractor"
      };
    };
    Manager_Reference: { WID: string } | null;
    Location_Data: { Name: string } | null;
  };
}

// Simulated Workday API responses
const WORKDAY_DATA: Record<string, WorkdayWorker[]> = {
  workday_initech: [
    {
      Worker_Reference: {
        WID: "wd-3001",
        ID: [{ type: "Employee_ID", value: "EMP-3001" }],
      },
      Worker_Data: {
        Personal_Data: {
          Name_Data: {
            Legal_Name_Data: {
              Name_Detail_Data: { First_Name: "James", Last_Name: "Chen" },
            },
          },
          Contact_Data: {
            Email_Address_Data: [
              {
                Email_Address: "james.chen@initech.com",
                Usage_Data: { Public: true },
              },
            ],
          },
        },
        Employment_Data: {
          Worker_Job_Data: {
            Position_Data: {
              Business_Title: "VP of Engineering",
              Job_Profile_Summary_Data: { Management_Level: "VP" },
            },
            Organization_Data: { name: "Engineering", type: "Department" },
          },
          Worker_Status_Data: {
            Active: true,
            Hire_Date: "2019-01-15",
            Termination_Date: null,
            Employee_Type: "Regular",
          },
        },
        Manager_Reference: null,
        Location_Data: { Name: "NYC Office" },
      },
    },
    {
      Worker_Reference: {
        WID: "wd-3002",
        ID: [{ type: "Employee_ID", value: "EMP-3002" }],
      },
      Worker_Data: {
        Personal_Data: {
          Name_Data: {
            Legal_Name_Data: {
              Name_Detail_Data: { First_Name: "Maria", Last_Name: "Garcia" },
            },
          },
          Contact_Data: {
            Email_Address_Data: [
              {
                Email_Address: "maria.garcia@initech.com",
                Usage_Data: { Public: true },
              },
            ],
          },
        },
        Employment_Data: {
          Worker_Job_Data: {
            Position_Data: {
              Business_Title: "Staff Software Engineer",
              Job_Profile_Summary_Data: { Management_Level: "Individual Contributor" },
            },
            Organization_Data: { name: "Platform", type: "Department" },
          },
          Worker_Status_Data: {
            Active: true,
            Hire_Date: "2021-06-01",
            Termination_Date: null,
            Employee_Type: "Regular",
          },
        },
        Manager_Reference: { WID: "wd-3001" },
        Location_Data: { Name: "NYC Office" },
      },
    },
    {
      Worker_Reference: {
        WID: "wd-3003",
        ID: [{ type: "Employee_ID", value: "EMP-3003" }],
      },
      Worker_Data: {
        Personal_Data: {
          Name_Data: {
            Legal_Name_Data: {
              Name_Detail_Data: { First_Name: "Alex", Last_Name: "Novak" },
            },
          },
          Contact_Data: {
            Email_Address_Data: [
              {
                Email_Address: "alex.novak@initech.com",
                Usage_Data: { Public: true },
              },
            ],
          },
        },
        Employment_Data: {
          Worker_Job_Data: {
            Position_Data: {
              Business_Title: "Security Consultant",
              Job_Profile_Summary_Data: { Management_Level: "Individual Contributor" },
            },
            Organization_Data: { name: "Security", type: "Department" },
          },
          Worker_Status_Data: {
            Active: true,
            Hire_Date: "2024-01-08",
            Termination_Date: null,
            Employee_Type: "Contractor",
          },
        },
        Manager_Reference: { WID: "wd-3001" },
        Location_Data: { Name: "Remote" },
      },
    },
  ],
};

function mapEmploymentType(
  wdType: string
): UnifiedEmployee["employment_type"] {
  const mapping: Record<string, UnifiedEmployee["employment_type"]> = {
    Regular: "FULL_TIME",
    Temporary: "PART_TIME",
    Contractor: "CONTRACT",
  };
  return mapping[wdType] ?? null;
}

function toISODateTime(dateStr: string | null): string | null {
  if (!dateStr) return null;
  return new Date(dateStr).toISOString();
}

function transformWorker(raw: WorkdayWorker): UnifiedEmployee {
  const nameData =
    raw.Worker_Data.Personal_Data.Name_Data.Legal_Name_Data.Name_Detail_Data;
  const emailEntry =
    raw.Worker_Data.Personal_Data.Contact_Data.Email_Address_Data.find(
      (e) => e.Usage_Data.Public
    );
  const jobData = raw.Worker_Data.Employment_Data.Worker_Job_Data;
  const statusData = raw.Worker_Data.Employment_Data.Worker_Status_Data;

  return {
    remote_id: raw.Worker_Reference.WID,
    first_name: nameData.First_Name,
    last_name: nameData.Last_Name,
    email: emailEntry?.Email_Address ?? "",
    job_title: jobData.Position_Data.Business_Title || null,
    department: jobData.Organization_Data.name || null,
    employment_type: mapEmploymentType(statusData.Employee_Type),
    employment_status: statusData.Active ? "ACTIVE" : "TERMINATED",
    start_date: toISODateTime(statusData.Hire_Date),
    termination_date: toISODateTime(statusData.Termination_Date),
    manager_id: raw.Worker_Data.Manager_Reference?.WID ?? null,
    work_location: raw.Worker_Data.Location_Data?.Name ?? null,
  };
}

export const workdayProvider: HRProvider = {
  name: "workday",

  async fetchEmployees(connectionId: string): Promise<UnifiedEmployee[]> {
    // In production, this would call the Workday RaaS/REST API
    const raw = WORKDAY_DATA[connectionId] ?? [];
    return raw.map(transformWorker);
  },

  async fetchEmployee(
    connectionId: string,
    remoteId: string
  ): Promise<UnifiedEmployee | null> {
    const raw = WORKDAY_DATA[connectionId]?.find(
      (w) => w.Worker_Reference.WID === remoteId
    );
    return raw ? transformWorker(raw) : null;
  },
};
