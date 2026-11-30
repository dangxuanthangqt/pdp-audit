// Job `holidays` (Python web api_holidays_refresh): ask every holiday source for last, this and next year (today in
// PDP_TIMEZONE). A failing source keeps its cached dates and is listed in the result.

import { defaultJobDeps, type JobDeps } from '@/lib/jobs/job-deps';
import { holidaysMessage } from '@/lib/jobs/job-results';
import { workerPayload } from '@/lib/jobs/job-types';
import { jobNotifier } from '@/lib/jobs/progress';
import { calendarYears, refreshCalendar } from '@/lib/season/holidays';
import type { Handler } from '../handler-registry';

export const makeHolidaysJob = (deps: JobDeps = defaultJobDeps): Handler => async (ctx) => {
  workerPayload('holidays', ctx.job.payload);
  const notify = jobNotifier(ctx);
  const years = calendarYears(deps.today());
  notify(`Reading the holiday calendars for ${years.join(', ')} …`);
  const res = await refreshCalendar(ctx.handle, years, deps.holidayProviders());
  return { message: holidaysMessage(res), ...res };
};
