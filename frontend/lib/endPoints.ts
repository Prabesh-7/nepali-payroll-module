import { BASE_URL } from "./config";

export const endPoints = {
  baseUrl: BASE_URL,
  employees: {
    get: `${BASE_URL}/api/employees`,
    byId: (employeeId: number) => `${BASE_URL}/api/employees/${employeeId}`,
  },
};
