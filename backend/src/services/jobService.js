import { EventEmitter } from "node:events";
import { v4 as uuidv4 } from "uuid";

const jobEvents = new EventEmitter();
const jobs = new Map();

const emitJobUpdate = (jobId) => {
  const job = jobs.get(jobId);
  if (job) {
    jobEvents.emit(`job:${jobId}`, job);
  }
};

export const jobService = {
  createJob(urls, explicitId = null) {
    const job = {
      id: explicitId || uuidv4(),
      status: "queued",
      total: urls.length,
      completed: 0,
      progress: 0,
      activeScanUrl: null,
      pagesFound: 0,
      urls,
      results: [],
      errors: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    jobs.set(job.id, job);
    emitJobUpdate(job.id);
    return job;
  },

  setStatus(jobId, status) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.status = status;
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  updateProgress(jobId, { activeUrl, pagesFound }) {
    const job = jobs.get(jobId);
    if (!job) return;
    if (activeUrl !== undefined) job.activeScanUrl = activeUrl;
    if (pagesFound !== undefined) job.pagesFound = pagesFound;
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  appendResult(jobId, result) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.results.push(result);
    job.completed += 1;
    job.progress = Math.round((job.completed / job.total) * 100);
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  appendError(jobId, error) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.errors.push(error);
    job.completed += 1;
    job.progress = Math.round((job.completed / job.total) * 100);
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  complete(jobId) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.status = "completed";
    job.progress = 100;
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  fail(jobId, message) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.status = "failed";
    job.errors.push(message);
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  cancelJob(jobId) {
    const job = jobs.get(jobId);
    if (!job) return;
    job.status = "cancelled";
    job.updatedAt = new Date().toISOString();
    emitJobUpdate(jobId);
  },

  getJob(jobId) {
    return jobs.get(jobId) || null;
  },

  subscribe(jobId, listener) {
    jobEvents.on(`job:${jobId}`, listener);
    return () => jobEvents.off(`job:${jobId}`, listener);
  }
};

