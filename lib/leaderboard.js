import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './scenarios.js';

const MAX_RECORDS = 500;
const MAX_SCORE = 25000;

export function localDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

export function cleanInitials(v) {
  const s = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
  return s.length ? s : 'AAA';
}

export class Leaderboard {
  constructor(file = path.join(ROOT, 'data', 'runtime', 'leaderboard.json')) {
    this.file = file;
    this.records = [];
    this.load();
  }

  load() {
    try {
      const arr = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(arr)) this.records = arr;
    } catch { this.records = []; }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.records));
    fs.renameSync(tmp, this.file); // atomic: a power cut at the booth never corrupts the board
  }

  add(input, now = new Date()) {
    const score = Math.max(0, Math.min(MAX_SCORE, Math.floor(Number(input.score) || 0)));
    const rec = {
      initials: cleanInitials(input.initials),
      score,
      accuracy: Math.max(0, Math.min(100, Math.round(Number(input.accuracy) || 0))),
      bestStreak: Math.max(0, Math.min(99, Math.floor(Number(input.bestStreak) || 0))),
      at: now.toISOString(),
      day: localDay(now),
    };
    this.records.push(rec);
    this.records.sort((a, b) => b.score - a.score || a.at.localeCompare(b.at));
    this.records = this.records.slice(0, MAX_RECORDS);
    this.save();
    return { record: rec, rankToday: this.rankOf(rec, 'today', now), rankAll: this.rankOf(rec, 'all', now) };
  }

  list(scope = 'today', limit = 10, now = new Date()) {
    const day = localDay(now);
    const rows = scope === 'all' ? this.records : this.records.filter((r) => r.day === day);
    return rows.slice(0, limit);
  }

  rankOf(rec, scope, now = new Date()) {
    const day = localDay(now);
    const rows = scope === 'all' ? this.records : this.records.filter((r) => r.day === day);
    return rows.indexOf(rec) + 1;
  }

  clear() { this.records = []; this.save(); }
}
