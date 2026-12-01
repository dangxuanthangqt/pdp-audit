import { Banner } from '@/components/shell/banner';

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

/**
 * Why an import was refused. The whole file is rejected, nothing was stored; every problem is listed, none cut off.
 * The approved error Banner (role alert): only the icon and the headline carry the red, the problems stay dark text.
 */
export function ImportRefusal({ error }: { error: string }) {
  const groups = groupsOf(error);
  return (
    <Banner
      variant="error"
      title="Nhập thất bại: file bị từ chối cả file, chưa có kết quả nào được lưu. Sửa các lỗi dưới đây (nhờ Claude Code ghi lại file) rồi nhập lại."
    >
      <ul lang="en" aria-label="Các lỗi của file kết quả" className="mt-2 flex list-none flex-col gap-2 pl-0">
        {groups.map((g, i) => (
          <li key={i} className="wrap-anywhere">
            <span className="font-medium text-foreground">{g.title}</span>
            {g.problems.length ? (
              <ul className="mt-1 list-disc pl-5">
                {g.problems.map((p, j) => <li key={j}>{p}</li>)}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </Banner>
  );
}
