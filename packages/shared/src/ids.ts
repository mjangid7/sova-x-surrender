import { z } from "zod";

/** Every id in the database is a UUID. */
export const uuid = z.uuid();

/** Timestamps always carry a time zone (Postgres `timestamptz`), sent as ISO 8601. */
export const timestamp = z.iso.datetime({ offset: true });

/** A calendar day (Postgres `date`), as YYYY-MM-DD. */
export const day = z.iso.date();
