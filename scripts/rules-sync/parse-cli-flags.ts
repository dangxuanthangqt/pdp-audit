// Flags of the rules CLIs (rules:sync, rules:export): `--name <value>` flags and bare switches, in any order, each at
// most once. Anything else (an unknown flag, a missing value, a repeated flag, a stray word) is bad usage: null.

export interface CliFlags {
  values: Record<string, string>;
  switches: Set<string>;
}

export function parseCliFlags(argv: readonly string[], spec: { values?: readonly string[]; switches?: readonly string[] }): CliFlags | null {
  const out: CliFlags = { values: {}, switches: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (spec.switches?.includes(arg) && !out.switches.has(arg)) out.switches.add(arg);
    else if (spec.values?.includes(arg) && !(arg in out.values) && argv[i + 1] && !argv[i + 1]!.startsWith('--')) out.values[arg] = argv[++i]!;
    else return null;
  }
  return out;
}
