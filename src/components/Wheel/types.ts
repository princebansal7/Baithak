export interface Choice {
  id: string;
  label: string;
  color: string;
  description?: string;
}

export interface SpinResult {
  id: string;
  choice: Choice;
  timestamp: number;
}
