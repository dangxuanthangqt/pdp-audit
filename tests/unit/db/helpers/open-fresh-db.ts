// Child-process body: open (and migrate) the database file given as argv[2].
import { closeHandle, openDatabase } from '@/lib/db/client';

const handle = openDatabase(process.argv[2]!);
closeHandle(handle);
