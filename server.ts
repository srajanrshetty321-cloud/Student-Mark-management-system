import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface StudentMarkDTO {
  studentId: number;
  studentName: string;
  subject: string;
  marks: number;
  examDate: string;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  data?: {
    studentName: string;
    subject: string;
    marks: number;
    examDate: string;
  };
}

const dbPath = path.resolve(__dirname, 'student_marks.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS StudentMarks (
    StudentID INTEGER PRIMARY KEY AUTOINCREMENT,
    StudentName TEXT NOT NULL,
    Subject TEXT NOT NULL,
    Marks INTEGER NOT NULL CHECK (Marks >= 0 AND Marks <= 100),
    ExamDate TEXT NOT NULL
  );
`);

const countRow = db.prepare('SELECT COUNT(*) AS count FROM StudentMarks').get() as { count: number };
if (countRow.count === 0) {
  const insertSeed = db.prepare(
    'INSERT INTO StudentMarks (StudentID, StudentName, Subject, Marks, ExamDate) VALUES (?, ?, ?, ?, ?)'
  );
  const seedRecords: Array<[number, string, string, number, string]> = [
    [9, 'nithesh', 'Artificial Intelligence', 100, '2026-11-30'],
    [10, 'sthuthi', 'Artificial Intelligence', 78, '2026-10-28'],
    [11, 'Sam', 'E-waste Management', 45, '2026-11-04'],
    [12, 'swathi', 'EAD Spring Boot', 76, '2026-11-26'],
    [13, 'sthuthi', 'Software Engineering and Management', 50, '2026-11-12'],
    [14, 'nithesh', 'Research Methodology', 100, '2026-11-30'],
    [15, 'nithesh', 'Computer Networks', 100, '2026-11-30'],
  ];
  for (const row of seedRecords) {
    insertSeed.run(...row);
  }
}

function mapRow(row: Record<string, unknown>): StudentMarkDTO {
  return {
    studentId: Number(row.StudentID),
    studentName: String(row.StudentName),
    subject: String(row.Subject),
    marks: Number(row.Marks),
    examDate: String(row.ExamDate),
  };
}

function validateMarkPayload(body: unknown): ValidationResult {
  const errors: string[] = [];
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be a JSON object.'] };
  }

  const payload = body as Record<string, unknown>;
  const studentName = typeof payload.studentName === 'string' ? payload.studentName.trim() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const examDate = typeof payload.examDate === 'string' ? payload.examDate.trim() : '';
  const rawMarks = payload.marks;
  const parsedMarks =
    typeof rawMarks === 'number'
      ? rawMarks
      : typeof rawMarks === 'string' && rawMarks.trim() !== ''
        ? Number(rawMarks)
        : NaN;

  if (!studentName) {
    errors.push('Student Name is required.');
  } else if (/\d/.test(studentName)) {
    errors.push('Student Name cannot contain numbers.');
  } else if (studentName.length > 100) {
    errors.push('Student Name must be at most 100 characters.');
  }

  if (!subject) {
    errors.push('Subject is required.');
  } else if (subject.length > 50) {
    errors.push('Subject must be at most 50 characters.');
  }

  if (!Number.isInteger(parsedMarks) || parsedMarks < 0 || parsedMarks > 100) {
    errors.push('Marks must be an integer between 0 and 100.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
    errors.push('Exam Date must be a valid date in YYYY-MM-DD format.');
  } else {
    const dateObj = new Date(`${examDate}T00:00:00Z`);
    if (Number.isNaN(dateObj.getTime()) || dateObj.toISOString().slice(0, 10) !== examDate) {
      errors.push('Exam Date is not a valid calendar date.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    data: {
      studentName,
      subject,
      marks: parsedMarks,
      examDate,
    },
  };
}

async function createServer() {
  const app = express();
  app.use(express.json());

  // Report endpoints (must come before /:studentId)
  app.get('/api/v1/marks/reports/threshold', (req: Request, res: Response) => {
    const rawMin = req.query.minMarks;
    const minMarks = Number(rawMin);
    if (rawMin === undefined || rawMin === '' || !Number.isFinite(minMarks) || minMarks < 0 || minMarks > 100) {
      res.status(400).json({ message: 'Query parameter minMarks must be a number between 0 and 100.' });
      return;
    }

    const rows = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE Marks >= ? ORDER BY Marks DESC, StudentID ASC')
      .all(Math.floor(minMarks)) as Record<string, unknown>[];

    res.status(200).json(rows.map(mapRow));
  });

  app.get('/api/v1/marks/reports/subject', (req: Request, res: Response) => {
    const subject = typeof req.query.subject === 'string' ? req.query.subject.trim() : '';
    if (!subject) {
      res.status(400).json({ message: 'Query parameter subject is required.' });
      return;
    }

    const exactRows = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE LOWER(Subject) = LOWER(?) ORDER BY Marks DESC, StudentID ASC')
      .all(subject) as Record<string, unknown>[];

    const rows =
      exactRows.length > 0
        ? exactRows
        : (db
            .prepare("SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE LOWER(Subject) LIKE '%' || LOWER(?) || '%' ORDER BY Marks DESC, StudentID ASC")
            .all(subject) as Record<string, unknown>[]);

    res.status(200).json(rows.map(mapRow));
  });

  app.get('/api/v1/marks/reports/top', (req: Request, res: Response) => {
    const rawLimit = req.query.limit;
    const limit = rawLimit === undefined || rawLimit === '' ? 5 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      res.status(400).json({ message: 'Query parameter limit must be a positive integer between 1 and 100.' });
      return;
    }

    const rows = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks ORDER BY Marks DESC, StudentID ASC LIMIT ?')
      .all(limit) as Record<string, unknown>[];

    res.status(200).json(rows.map(mapRow));
  });

  // Full CRUD endpoints
  app.get('/api/v1/marks', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks ORDER BY StudentID ASC')
      .all() as Record<string, unknown>[];

    res.status(200).json(rows.map(mapRow));
  });

  app.get('/api/v1/marks/:studentId', (req: Request, res: Response) => {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      res.status(400).json({ message: 'Invalid studentId parameter.' });
      return;
    }

    const row = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE StudentID = ?')
      .get(studentId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ message: `Student mark record ${studentId} not found.` });
      return;
    }

    res.status(200).json(mapRow(row));
  });

  app.post('/api/v1/marks', (req: Request, res: Response) => {
    const validation = validateMarkPayload(req.body);
    if (!validation.valid || !validation.data) {
      res.status(400).json({ message: validation.errors.join(' '), errors: validation.errors });
      return;
    }

    const { studentName, subject, marks, examDate } = validation.data;
    const result = db
      .prepare('INSERT INTO StudentMarks (StudentName, Subject, Marks, ExamDate) VALUES (?, ?, ?, ?)')
      .run(studentName, subject, marks, examDate);

    const createdId = Number(result.lastInsertRowid);
    const createdRow = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE StudentID = ?')
      .get(createdId) as Record<string, unknown>;

    res.status(201).json(mapRow(createdRow));
  });

  app.put('/api/v1/marks/:studentId', (req: Request, res: Response) => {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      res.status(400).json({ message: 'Invalid studentId parameter.' });
      return;
    }

    const existing = db
      .prepare('SELECT StudentID FROM StudentMarks WHERE StudentID = ?')
      .get(studentId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ message: `Student mark record ${studentId} not found.` });
      return;
    }

    const validation = validateMarkPayload(req.body);
    if (!validation.valid || !validation.data) {
      res.status(400).json({ message: validation.errors.join(' '), errors: validation.errors });
      return;
    }

    const { studentName, subject, marks, examDate } = validation.data;
    db.prepare(
      'UPDATE StudentMarks SET StudentName = ?, Subject = ?, Marks = ?, ExamDate = ? WHERE StudentID = ?'
    ).run(studentName, subject, marks, examDate, studentId);

    const updatedRow = db
      .prepare('SELECT StudentID, StudentName, Subject, Marks, ExamDate FROM StudentMarks WHERE StudentID = ?')
      .get(studentId) as Record<string, unknown>;

    res.status(200).json(mapRow(updatedRow));
  });

  app.delete('/api/v1/marks/:studentId', (req: Request, res: Response) => {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      res.status(400).json({ message: 'Invalid studentId parameter.' });
      return;
    }

    const result = db.prepare('DELETE FROM StudentMarks WHERE StudentID = ?').run(studentId);
    if (result.changes === 0) {
      res.status(404).json({ message: `Student mark record ${studentId} not found.` });
      return;
    }

    res.status(204).send();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Student Mark Management server running at http://localhost:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
