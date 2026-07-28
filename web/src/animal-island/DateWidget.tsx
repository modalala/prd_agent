import { useEffect, useState } from 'react';
import { Solar } from 'lunar-javascript';
import { TapeTitle } from './TapeTitle';

type DateParts = {
  year: number;
  month: number;
  day: number;
  weekday: string; // "四"
  lunarMonth: string; // "六"
  lunarDay: string; // "初十"
};

function compute(date: Date): DateParts {
  const solar = Solar.fromDate(date);
  const lunar = solar.getLunar();
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    weekday: solar.getWeekInChinese(),
    lunarMonth: lunar.getMonthInChinese(),
    lunarDay: lunar.getDayInChinese(),
  };
}

export function DateWidget() {
  const [parts, setParts] = useState<DateParts>(() => compute(new Date()));

  useEffect(() => {
    const id = setInterval(() => setParts(compute(new Date())), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="relative flex h-56 w-60 flex-col items-center justify-center gap-3 rounded-xl bg-[#f7f3df] p-5 text-[#725d42] shadow-[0_8px_18px_rgba(114,93,66,0.22)] transition-all duration-300 ease-in-out"
      style={{ fontFamily: '"PingFang SC", "Microsoft YaHei", system-ui, sans-serif' }}
    >
      <TapeTitle text="今天是" />

      <div className="mt-6 text-xl font-bold">
        {parts.year}年{parts.month}月{parts.day}日
      </div>
      <div className="text-5xl font-black tracking-widest text-[#3f8f46]">
        星期{parts.weekday}
      </div>
      <div className="flex w-fit items-center gap-3 rounded-full bg-[#eadfcb] px-4 py-2 text-base font-semibold">
        农历 {parts.lunarMonth}月{parts.lunarDay}
      </div>
    </div>
  );
}
