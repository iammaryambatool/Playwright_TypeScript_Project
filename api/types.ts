/** Every response from this API is wrapped in the same envelope. */
export interface ApiResponse<T> {
  result: T;
  success: boolean;
  message: string;
  errors: unknown;
  traceId: string | null;
  timestamp: string;
}

export interface LoginRequest {
  username: string;
  password: string;
  appId: number;
}

export interface LoginResult {
  id: number;
  username: string;
  email: string;
  fullName: string;
  defaultLocationId: number;
  jwtToken: string;
}

export interface InventoryItem {
  breedGroupCode: string;
  animalType: string;
  head: number;
}
