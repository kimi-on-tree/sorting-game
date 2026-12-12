// Records one row per item ("trial") for the user study.
// Rows are kept in memory for the current session AND appended to localStorage,
// so data survives a page refresh. Export as CSV from the results screen.

const STORAGE_KEY = 'sortingGame.trials.v1';

const COLUMNS = [
  'participant', 'mode', 'sessionId', 'sessionStart',
  'trial', 'item', 'category', 'correctSide', 'response',
  'outcome', 'rtMs', 'timeLimitMs', 'speed', 'source', 'extra', 'timestamp',
];

export class Logger {
  constructor() {
    this.session = null;
    this.trials = [];
  }

  beginSession({ participantId, mode }) {
    const now = new Date();
    this.session = {
      participant: participantId,
      mode,
      sessionId: now.getTime().toString(36),
      sessionStart: now.toISOString(),
    };
    this.trials = [];
  }

  logTrial(trial) {
    const row = { ...this.session, ...trial, timestamp: new Date().toISOString() };
    this.trials.push(row);
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      all.push(row);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch (e) {
      console.warn('Could not persist trial to localStorage', e);
    }
  }

  summary() {
    const t = this.trials;
    const n = t.length;
    const count = (o) => t.filter((r) => r.outcome === o).length;
    const correct = count('correct');
    const correctRts = t.filter((r) => r.outcome === 'correct').map((r) => Number(r.rtMs));
    const meanRt = correctRts.length
      ? Math.round(correctRts.reduce((a, b) => a + b, 0) / correctRts.length)
      : null;
    return {
      total: n,
      correct,
      wrong: count('wrong'),
      miss: count('miss'),
      accuracy: n ? correct / n : 0,
      meanRtCorrect: meanRt,
      finalSpeed: n ? t[n - 1].speed : 0,
    };
  }

  static toCSV(rows) {
    const esc = (v) => {
      const s = v === undefined || v === null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => esc(r[c])).join(','))].join('\n');
  }

  static download(filename, rows) {
    const blob = new Blob([Logger.toCSV(rows)], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  downloadSession() {
    if (!this.session) return;
    const { participant, mode, sessionId } = this.session;
    Logger.download(`trials_${participant}_${mode}_${sessionId}.csv`, this.trials);
  }

  downloadAll() {
    let all = [];
    try { all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { /* ignore */ }
    Logger.download('trials_all_sessions.csv', all);
  }
}
