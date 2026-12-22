export type Status = 'pass' | 'mismatch' | 'unverified' | 'not_applicable';

export interface Result {
  check: string;
  file: string;
  status: Status;
  detail: string;
}

export const message = (error: unknown) => error instanceof Error ? error.message : String(error);

export const scoped = (results: Result[], file: string) => {
  return (check: string, status: Status, detail: string) => {
    results.push({ check, file, status, detail });
  };
};
