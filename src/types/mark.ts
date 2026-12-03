export interface StudentMark {
  studentId: number;
  studentName: string;
  subject: string;
  marks: number;
  examDate: string;
}

export interface StudentMarkInput {
  studentName: string;
  subject: string;
  marks: number;
  examDate: string;
}

export type ActiveReportMode =
  | { type: 'all' }
  | { type: 'threshold'; minMarks: number }
  | { type: 'subject'; subject: string }
  | { type: 'top'; limit: number };
