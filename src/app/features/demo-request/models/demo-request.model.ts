export interface DemoRequestPayload {
  id: number;
  name: string;
  email: string;
  phone: string;
  activityType: string;
  companyName: string;
  programId: number;
}

export interface DemoRequest extends Omit<DemoRequestPayload, 'programId'> {
  programName?: string;
  programId?: number;
  isDone: boolean | null | undefined;
}
