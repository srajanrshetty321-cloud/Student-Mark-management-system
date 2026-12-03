import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroBanner } from './components/HeroBanner';
import { MarkFormView } from './components/MarkFormView';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import {
  createMark,
  deleteMark,
  fetchAllMarks,
  fetchMarksBySubject,
  fetchMarksByThreshold,
  fetchTopScorers,
  updateMark,
} from './services/marksApi';
import { ActiveReportMode, StudentMark, StudentMarkInput } from './types/mark';

type AppView = 'dashboard' | 'form';

const PASS_THRESHOLD = 35;

export default function App() {
  const [view, setView] = useState<AppView>('dashboard');
  const [records, setRecords] = useState<StudentMark[]>([]);
  const [allSubjects, setAllSubjects] = useState<string[]>([]);
  const [editingRecord, setEditingRecord] = useState<StudentMark | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentMark | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Quick Reports input state
  const [minMarksInput, setMinMarksInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [topLimitInput, setTopLimitInput] = useState('5');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportMode, setReportMode] = useState<ActiveReportMode>({ type: 'all' });

  const loadAllRecords = useCallback(async (clearInputs = false) => {
    setIsLoading(true);
    setErrorBanner(null);
    try {
      const data = await fetchAllMarks();
      setRecords(data);
      setAllSubjects(Array.from(new Set(data.map((r) => r.subject))));
      setReportMode({ type: 'all' });
      if (clearInputs) {
        setMinMarksInput('');
        setSubjectInput('');
        setTopLimitInput('5');
        setSearchQuery('');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load student marks.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllRecords(false);
  }, [loadAllRecords]);

  useEffect(() => {
    if (!feedbackBanner) return;
    const timer = window.setTimeout(() => setFeedbackBanner(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedbackBanner]);

  const handleFilterThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const trimmed = minMarksInput.trim();
    const minVal = trimmed === '' ? NaN : Number(trimmed);
    if (!Number.isFinite(minVal) || minVal < 0 || minVal > 100) {
      setErrorBanner('Please enter a valid minimum marks value between 0 and 100.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchMarksByThreshold(Math.floor(minVal));
      setRecords(data);
      setReportMode({ type: 'threshold', minMarks: Math.floor(minVal) });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to filter by minimum marks.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const trimmed = subjectInput.trim();
    if (!trimmed) {
      setErrorBanner('Please enter a subject name to view the subject-wise report.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchMarksBySubject(trimmed);
      setRecords(data);
      setReportMode({ type: 'subject', subject: trimmed });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load subject-wise report.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleShowTopScorers = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const limitVal = Number(topLimitInput.trim());
    if (!Number.isInteger(limitVal) || limitVal < 1 || limitVal > 100) {
      setErrorBanner('Top Scorers limit must be a whole number between 1 and 100.');
      return;
    }

    setIsLoading(true);
    try {
      const data = await fetchTopScorers(limitVal);
      setRecords(data);
      setReportMode({ type: 'top', limit: limitVal });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load top scorers.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveMark = async (payload: StudentMarkInput, editingId?: number) => {
    if (editingId !== undefined) {
      await updateMark(editingId, payload);
      setFeedbackBanner(`Updated record for ${payload.studentName}.`);
    } else {
      await createMark(payload);
      setFeedbackBanner(`Saved record for ${payload.studentName}.`);
    }
    setEditingRecord(null);
    setView('dashboard');
    await loadAllRecords(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setErrorBanner(null);
    try {
      await deleteMark(deleteTarget.studentId);
      setFeedbackBanner(`Deleted record for ${deleteTarget.studentName}.`);
      setDeleteTarget(null);
      if (reportMode.type === 'threshold') {
        const data = await fetchMarksByThreshold(reportMode.minMarks);
        setRecords(data);
      } else if (reportMode.type === 'subject') {
        const data = await fetchMarksBySubject(reportMode.subject);
        setRecords(data);
      } else if (reportMode.type === 'top') {
        const data = await fetchTopScorers(reportMode.limit);
        setRecords(data);
      } else {
        await loadAllRecords(false);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to delete record.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.studentName.toLowerCase().includes(q) ||
        r.subject.toLowerCase().includes(q) ||
        String(r.studentId).includes(q)
    );
  }, [records, searchQuery]);

  const kpiStats = useMemo(() => {
    const count = filteredRecords.length;
    if (count === 0) {
      return { total: 0, average: '0.0', highest: 0 };
    }
    const sum = filteredRecords.reduce((acc, r) => acc + r.marks, 0);
    const highest = filteredRecords.reduce((max, r) => (r.marks > max ? r.marks : max), 0);
    return {
      total: count,
      average: (sum / count).toFixed(1),
      highest,
    };
  }, [filteredRecords]);

  const reportSubtitle = useMemo(() => {
    switch (reportMode.type) {
      case 'threshold':
        return `Filtered by marks >= ${reportMode.minMarks}`;
      case 'subject':
        return `Subject report: ${reportMode.subject}`;
      case 'top':
        return `Top ${reportMode.limit} scorer(s)`;
      default:
        return 'All registered records';
    }
  }, [reportMode]);

  const openAddForm = () => {
    setEditingRecord(null);
    setErrorBanner(null);
    setView('form');
  };

  const openEditForm = (record: StudentMark) => {
    setEditingRecord(record);
    setErrorBanner(null);
    setView('form');
  };

  const navigateDashboard = () => {
    setEditingRecord(null);
    setView('dashboard');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f7fb] text-[#0f2342]">
      <Navbar onNavigateHome={navigateDashboard} />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-6 py-7">
        {view === 'form' ? (
          <>
            <HeroBanner
              title={editingRecord ? 'Edit Student Marks' : 'Add Student Marks'}
              subtitle={
                editingRecord
                  ? 'Update student details and examination marks.'
                  : 'Enter student details and examination marks.'
              }
            />
            <MarkFormView
              editingRecord={editingRecord}
              availableSubjects={allSubjects}
              onSubmit={handleSaveMark}
              onCancel={navigateDashboard}
            />
          </>
        ) : (
          <>
            <HeroBanner
              title="Marks Dashboard"
              subtitle="Add, manage and analyse student examination records."
            />

            {/* Section Header */}
            <div className="mt-7 flex items-center justify-between gap-4">
              <h2 className="text-[19px] font-bold text-[#0f2342]">Student Records</h2>
              <button
                type="button"
                onClick={openAddForm}
                className="rounded-lg bg-[#2557b8] hover:bg-[#1e489c] text-white text-sm font-semibold px-4 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                + Add Mark
              </button>
            </div>

            {errorBanner && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 flex items-center justify-between gap-4"
              >
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {feedbackBanner && (
              <div
                role="status"
                className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 flex items-center justify-between gap-4"
              >
                <span>{feedbackBanner}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Quick Reports Card */}
            <section className="mt-4 bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6">
              <h3 className="text-[15px] font-bold text-[#0f2342] mb-4">Quick Reports</h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Minimum Marks Filter */}
                <form onSubmit={handleFilterThreshold}>
                  <label
                    htmlFor="minMarksInput"
                    className="block text-xs font-semibold text-[#0f2342] mb-1.5"
                  >
                    Minimum Marks
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="minMarksInput"
                      type="number"
                      min={0}
                      max={100}
                      value={minMarksInput}
                      onChange={(e) => setMinMarksInput(e.target.value)}
                      placeholder="e.g. 40"
                      className="w-full min-w-0 h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-lg border border-[#93c5fd] bg-white hover:bg-blue-50 text-[#2563eb] text-sm font-medium px-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Filter
                    </button>
                  </div>
                </form>

                {/* Subject-wise Report */}
                <form onSubmit={handleFilterSubject}>
                  <label
                    htmlFor="subjectFilterInput"
                    className="block text-xs font-semibold text-[#0f2342] mb-1.5"
                  >
                    Subject-wise Report
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="subjectFilterInput"
                      type="text"
                      value={subjectInput}
                      onChange={(e) => setSubjectInput(e.target.value)}
                      placeholder="Enter subject"
                      className="w-full min-w-0 h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-lg border border-[#93c5fd] bg-white hover:bg-blue-50 text-[#2563eb] text-sm font-medium px-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      View
                    </button>
                  </div>
                </form>

                {/* Top Scorers */}
                <form onSubmit={handleShowTopScorers}>
                  <label
                    htmlFor="topLimitInput"
                    className="block text-xs font-semibold text-[#0f2342] mb-1.5"
                  >
                    Top Scorers
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="topLimitInput"
                      type="number"
                      min={1}
                      max={100}
                      value={topLimitInput}
                      onChange={(e) => setTopLimitInput(e.target.value)}
                      placeholder="5"
                      className="w-full min-w-0 h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-lg border border-[#93c5fd] bg-white hover:bg-blue-50 text-[#2563eb] text-sm font-medium px-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Show Top
                    </button>
                  </div>
                </form>
              </div>

              <button
                type="button"
                onClick={() => loadAllRecords(true)}
                className="mt-4 w-full h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0f2342] transition-colors cursor-pointer"
              >
                Show All Records
              </button>
            </section>

            {/* KPI Summary Row */}
            <section className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-6 py-5">
                <p className="text-xs font-medium text-slate-500">Total Records</p>
                <p className="mt-1.5 text-[28px] font-bold text-[#0f2342] tabular-nums leading-none">
                  {kpiStats.total}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-6 py-5">
                <p className="text-xs font-medium text-slate-500">Average Marks</p>
                <p className="mt-1.5 text-[28px] font-bold text-[#0f2342] tabular-nums leading-none">
                  {kpiStats.average}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-6 py-5">
                <p className="text-xs font-medium text-slate-500">Highest Marks</p>
                <p className="mt-1.5 text-[28px] font-bold text-[#0f2342] tabular-nums leading-none">
                  {kpiStats.highest}
                </p>
              </div>
            </section>

            {/* Student Marks Report Table Card */}
            <section className="mt-5 bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
              <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-[16px] font-bold text-[#0f2342]">Student Marks Report</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{reportSubtitle}</p>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student or subject"
                  aria-label="Search student or subject"
                  className="h-10 w-full sm:w-64 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-[#0f2342] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#2557b8]"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#f8fafc] border-y border-slate-200/70 text-[11px] font-bold tracking-wider uppercase text-slate-500">
                      <th className="py-3 pl-6 pr-4">ID</th>
                      <th className="py-3 px-4">STUDENT</th>
                      <th className="py-3 px-4">SUBJECT</th>
                      <th className="py-3 px-4">MARKS</th>
                      <th className="py-3 px-4">EXAM DATE</th>
                      <th className="py-3 px-4">RESULT</th>
                      <th className="py-3 pl-4 pr-6">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {isLoading ? (
                      Array.from({ length: 4 }).map((_, idx) => (
                        <tr key={idx}>
                          <td className="py-3.5 pl-6 pr-4">
                            <div className="h-4 w-6 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="h-4 w-40 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="h-5 w-12 rounded bg-slate-100 animate-pulse" />
                          </td>
                          <td className="py-3.5 pl-4 pr-6">
                            <div className="h-7 w-28 rounded bg-slate-100 animate-pulse" />
                          </td>
                        </tr>
                      ))
                    ) : filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 px-6 text-center text-slate-500">
                          <p className="text-sm font-medium text-[#0f2342]">
                            No student mark records match your current view.
                          </p>
                          <div className="mt-3 flex items-center justify-center gap-3">
                            {reportMode.type !== 'all' || searchQuery.trim() !== '' ? (
                              <button
                                type="button"
                                onClick={() => loadAllRecords(true)}
                                className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
                              >
                                Show All Records
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={openAddForm}
                                className="rounded-lg bg-[#2557b8] hover:bg-[#1e489c] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                              >
                                + Add Mark
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredRecords.map((row) => {
                        const isPass = row.marks >= PASS_THRESHOLD;
                        return (
                          <tr
                            key={row.studentId}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-3.5 pl-6 pr-4 tabular-nums text-slate-600">
                              {row.studentId}
                            </td>
                            <td className="py-3.5 px-4 font-bold text-[#0f2342]">
                              {row.studentName}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">{row.subject}</td>
                            <td className="py-3.5 px-4 tabular-nums">
                              <span className="font-bold text-[#0f2342]">{row.marks}</span>
                              <span className="text-slate-400">/100</span>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-slate-700">
                              {row.examDate}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={
                                  isPass
                                    ? 'inline-block rounded bg-[#e8f8ee] px-2.5 py-0.5 text-xs font-semibold text-[#15803d]'
                                    : 'inline-block rounded bg-[#fee2e2] px-2.5 py-0.5 text-xs font-semibold text-[#b91c1c]'
                                }
                              >
                                {isPass ? 'Pass' : 'Fail'}
                              </span>
                            </td>
                            <td className="py-3.5 pl-4 pr-6">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditForm(row)}
                                  className="rounded border border-[#93c5fd] bg-white hover:bg-blue-50 px-3 py-1 text-xs font-medium text-[#2563eb] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(row)}
                                  className="rounded border border-[#fca5a5] bg-white hover:bg-red-50 px-3 py-1 text-xs font-medium text-[#dc2626] transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
                Showing {filteredRecords.length} of {records.length} record(s)
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="py-8 text-center text-xs text-slate-400">
        Student Mark Management System · Academic Records Portal
      </footer>

      <DeleteConfirmModal
        record={deleteTarget}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
