import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { StudentMark, StudentMarkInput } from '../types/mark';

const PRESET_SUBJECTS = [
  'Artificial Intelligence',
  'E-waste Management',
  'EAD Spring Boot',
  'Software Engineering and Management',
  'Research Methodology',
  'Computer Networks',
  'Database Management Systems',
  'Operating Systems',
  'Data Structures and Algorithms',
  'Cloud Computing',
];

interface MarkFormViewProps {
  editingRecord: StudentMark | null;
  availableSubjects: string[];
  onSubmit: (payload: StudentMarkInput, editingId?: number) => Promise<void>;
  onCancel: () => void;
}

export function MarkFormView({
  editingRecord,
  availableSubjects,
  onSubmit,
  onCancel,
}: MarkFormViewProps) {
  const subjectOptions = Array.from(new Set([...PRESET_SUBJECTS, ...availableSubjects]));

  const [studentName, setStudentName] = useState('');
  const [nameWarning, setNameWarning] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [marks, setMarks] = useState('');
  const [examDate, setExamDate] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingRecord) {
      setStudentName(editingRecord.studentName);
      if (subjectOptions.includes(editingRecord.subject)) {
        setSelectedSubject(editingRecord.subject);
        setCustomSubject('');
      } else {
        setSelectedSubject('__custom__');
        setCustomSubject(editingRecord.subject);
      }
      setMarks(String(editingRecord.marks));
      setExamDate(editingRecord.examDate);
    } else {
      setStudentName('');
      setSelectedSubject('');
      setCustomSubject('');
      setMarks('');
      setExamDate('');
    }
    setNameWarning(null);
    setErrorMessage(null);
  }, [editingRecord]);

  const handleStudentNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value;
    if (/\d/.test(rawValue)) {
      const cleanedValue = rawValue.replace(/\d+/g, '');
      setStudentName(cleanedValue);
      setNameWarning('Numbers are not allowed in Student Name.');
    } else {
      setStudentName(rawValue);
      if (nameWarning) {
        setNameWarning(null);
      }
    }
  };

  const handleReset = () => {
    if (editingRecord) {
      setStudentName(editingRecord.studentName);
      if (subjectOptions.includes(editingRecord.subject)) {
        setSelectedSubject(editingRecord.subject);
        setCustomSubject('');
      } else {
        setSelectedSubject('__custom__');
        setCustomSubject(editingRecord.subject);
      }
      setMarks(String(editingRecord.marks));
      setExamDate(editingRecord.examDate);
    } else {
      setStudentName('');
      setSelectedSubject('');
      setCustomSubject('');
      setMarks('');
      setExamDate('');
    }
    setNameWarning(null);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = studentName.trim();
    const resolvedSubject =
      selectedSubject === '__custom__' ? customSubject.trim() : selectedSubject.trim();
    const numericMarks = marks.trim() === '' ? NaN : Number(marks);

    if (!trimmedName) {
      setErrorMessage('Please enter the student name.');
      return;
    }
    if (/\d/.test(trimmedName)) {
      setNameWarning('Numbers are not allowed in Student Name.');
      setErrorMessage('Student Name cannot contain numbers.');
      return;
    }
    if (!resolvedSubject) {
      setErrorMessage('Please select or enter a subject.');
      return;
    }
    if (!Number.isInteger(numericMarks) || numericMarks < 0 || numericMarks > 100) {
      setErrorMessage('Marks must be a whole number between 0 and 100.');
      return;
    }
    if (!examDate) {
      setErrorMessage('Please choose an exam date.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          studentName: trimmedName,
          subject: resolvedSubject,
          marks: numericMarks,
          examDate,
        },
        editingRecord?.studentId
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[540px] mx-auto mt-8">
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6">
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="studentName"
              className="block text-xs font-semibold text-[#0f2342] mb-1.5"
            >
              Student Name
            </label>
            <input
              id="studentName"
              type="text"
              value={studentName}
              onChange={handleStudentNameChange}
              placeholder="Enter student name"
              maxLength={100}
              aria-invalid={Boolean(nameWarning)}
              className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#0f2342] placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                nameWarning
                  ? 'border-amber-400 focus:ring-amber-500/20 focus:border-amber-500'
                  : 'border-slate-200 focus:ring-blue-500/20 focus:border-[#2557b8]'
              }`}
            />
            {nameWarning && (
              <p
                role="alert"
                className="mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800"
              >
                {nameWarning}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="subject"
              className="block text-xs font-semibold text-[#0f2342] mb-1.5"
            >
              Subject
            </label>
            <select
              id="subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0f2342] focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
            >
              <option value="">Select Subject</option>
              {subjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
              <option value="__custom__">Other (Enter Custom Subject)</option>
            </select>

            {selectedSubject === '__custom__' && (
              <input
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="Enter custom subject name"
                maxLength={50}
                className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0f2342] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="marks"
              className="block text-xs font-semibold text-[#0f2342] mb-1.5"
            >
              Marks (0–100)
            </label>
            <input
              id="marks"
              type="number"
              min={0}
              max={100}
              step={1}
              value={marks}
              onChange={(e) => setMarks(e.target.value)}
              placeholder="Enter marks (0-100)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0f2342] placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
            />
          </div>

          <div>
            <label
              htmlFor="examDate"
              className="block text-xs font-semibold text-[#0f2342] mb-1.5"
            >
              Exam Date
            </label>
            <input
              id="examDate"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#0f2342] tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 rounded-lg bg-[#2557b8] hover:bg-[#1e489c] disabled:opacity-60 text-white text-sm font-semibold py-2.5 px-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isSubmitting
                ? 'Saving...'
                : editingRecord
                  ? 'Update Record'
                  : 'Save Record'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium py-2.5 px-5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          </div>
        </form>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}
