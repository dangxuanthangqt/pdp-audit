import { XCircle } from 'lucide-react';

interface Group {
  title: string;
  problems: string[];
}

/** The refusal text of a failed import: a line at column 0 names a file (or a problem with the file), the indented lines under it are its problems. */
function groupsOf(error: string): Group[] {
  const groups: Group[] = [];
  for (const line of error.split('\n')) {
    if (!line.trim()) continue;
    if (/^\s/.test(line) && groups.length) groups.at(-1)!.problems.push(line.trim());
    else groups.push({ title: line.trim(), problems: [] });
  }
  return groups;
}

/** Why an import was refused. The whole file is rejected, nothing was stored; every problem is listed, none cut off. */
export function ImportRefusal({ error }: { error: string }) {
  const groups = groupsOf(error);
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-card border border-status-fail bg-status-fail-bg p-3 text-sm text-status-fail">
      <p className="flex items-center gap-2 font-semibold">
        <XCircle aria-hidden="true" className="size-4 shrink-0" />
        Nhập thất bại: file bị từ chối cả file, chưa có kết quả nào được lưu. Sửa các lỗi dưới đây (nhờ Claude Code ghi lại file) rồi nhập lại.
      </p>
      <ul lang="en" aria-label="Các lỗi của file kết quả" className="flex list-none flex-col gap-2 pl-0">
        {groups.map((g, i) => (
          <li key={i} className="wrap-anywhere">
            <span className="font-semibold">{g.title}</span>
            {g.problems.length ? (
              <ul className="mt-1 list-disc pl-5">
                {g.problems.map((p, j) => <li key={j}>{p}</li>)}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
