// A holiday source answered something we cannot read (Python ValueError / KeyError from json, strptime or a missing
// key). refreshCalendar reports it per provider and year and keeps that provider's cached rows, like a FetchError.

export class HolidaySourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HolidaySourceError';
  }
}
