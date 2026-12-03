import { StudentMark, StudentMarkInput } from '../types/mark';

const API_BASE = '/api/v1/marks';

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (data && typeof data.message === 'string' && data.message.trim()) {
      return data.message;
    }
  } catch {
    // Fall through to status text
  }
  return `Request failed with status ${response.status}`;
}

export async function fetchAllMarks(): Promise<StudentMark[]> {
  const response = await fetch(API_BASE);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchMarksByThreshold(minMarks: number): Promise<StudentMark[]> {
  const params = new URLSearchParams({ minMarks: String(minMarks) });
  const response = await fetch(`${API_BASE}/reports/threshold?${params.toString()}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchMarksBySubject(subject: string): Promise<StudentMark[]> {
  const params = new URLSearchParams({ subject: subject.trim() });
  const response = await fetch(`${API_BASE}/reports/subject?${params.toString()}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function fetchTopScorers(limit: number): Promise<StudentMark[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  const response = await fetch(`${API_BASE}/reports/top?${params.toString()}`);
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function createMark(payload: StudentMarkInput): Promise<StudentMark> {
  const response = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function updateMark(studentId: number, payload: StudentMarkInput): Promise<StudentMark> {
  const response = await fetch(`${API_BASE}/${studentId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
  return response.json();
}

export async function deleteMark(studentId: number): Promise<void> {
  const response = await fetch(`${API_BASE}/${studentId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}
