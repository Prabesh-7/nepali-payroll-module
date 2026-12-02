const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const BASE_URL = configuredApiUrl.replace(/\/+$/, "");
