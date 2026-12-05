import { BASE_URL } from "./config";

export const endPoints = {
  baseUrl: BASE_URL,
  employees: {
    get: `${BASE_URL}/api/employees`,
    byId: (employeeId: number) => `${BASE_URL}/api/employees/${employeeId}`,
  },
  payroll: {
    runs: `${BASE_URL}/api/payroll/runs`,
    runById: (runId: number) => `${BASE_URL}/api/payroll/runs/${runId}`,
    costReport: (runId: number) =>
      `${BASE_URL}/api/payroll/runs/${runId}/cost-report`,
    employeeSlipById: (slipId: number) =>
      `${BASE_URL}/api/payroll/slips/${slipId}`,
  },
};
