export interface DemoRequestPayload {
  id: number;
  name: string;
  email: string;
  phone: string;
  activityType: string;
  companyName: string;
}

export interface DemoRequest extends DemoRequestPayload {
  isDone: boolean | null | undefined;
}
