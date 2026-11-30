import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Data-age markers: catalog, Odoo, home-page links, holiday cache.
export const meta = sqliteTable('meta', {
  key: text('key').primaryKey(),
  value: text('value'),
});

// Holiday calendar cache (Python holidays.py). One row per provider and date.
export const holidays = sqliteTable(
  'holidays',
  {
    occasion: text('occasion').notNull(),
    name: text('name').notNull(),
    year: integer('year').notNull(),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    source: text('source').notNull(),
    fetchedAt: text('fetched_at'),
  },
  (t) => [primaryKey({ columns: [t.occasion, t.name, t.year, t.startDate, t.source] })],
);
