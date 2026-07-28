declare module 'lunar-javascript' {
  export interface Solar {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getWeekInChinese(): string;
    getLunar(): Lunar;
  }
  export interface Lunar {
    getMonthInChinese(): string;
    getDayInChinese(): string;
  }
  export const Solar: {
    fromDate(date: Date): Solar;
    fromYmd(year: number, month: number, day: number): Solar;
  };
  export const Lunar: unknown;
}
