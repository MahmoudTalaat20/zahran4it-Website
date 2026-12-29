export interface ContactPayload {
  name: string;
  phone: string;
  email: string;
  message: string;
}
export interface ContactMessage extends ContactPayload {
  id: number;
}

