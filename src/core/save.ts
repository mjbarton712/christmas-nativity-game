export type ChapterId = 'road' | 'inn' | 'fields' | 'star' | 'manger';
export interface ChapterSave { done: boolean; scrolls: number[]; quiz: number }
interface Data {
  chapters: Partial<Record<ChapterId, ChapterSave>>;
  music: number; sfx: number; unlockAll: boolean; calm: boolean;
}
const KEY = 'nativity-v2';
const ORDER: ChapterId[] = ['road', 'inn', 'fields', 'star', 'manger'];

class Save {
  data: Data = {
    chapters: {}, music: 0.7, sfx: 0.8, unlockAll: false,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
  constructor() {
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* private mode */ }
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ } }
  chapter(id: ChapterId): ChapterSave {
    return (this.data.chapters[id] ??= { done: false, scrolls: [], quiz: 0 });
  }
  unlocked(id: ChapterId) {
    const i = ORDER.indexOf(id);
    return this.data.unlockAll || i === 0 || this.chapter(ORDER[i - 1]).done;
  }
  stars(id: ChapterId) {
    const c = this.chapter(id);
    if (id === 'manger') return c.done ? 3 : 0;
    return +c.done + +(c.done && c.scrolls.length >= 3) + +(c.quiz >= 3);
  }
  reset() { this.data.chapters = {}; this.write(); }
}
export const save = new Save();
