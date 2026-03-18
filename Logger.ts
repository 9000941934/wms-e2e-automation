
export type LogLevel = 'silent' | 'info' | 'debug';

export class Logger {
  private prefix: string;
  private level: LogLevel;

  constructor(prefix: string, level: LogLevel = 'info') {
    this.prefix = prefix;
    this.level = level;
  }
  private ts() { return new Date().toISOString(); }
  info(...a: any[])  { if (this.level !== 'silent') console.log(`[${this.prefix}]`, this.ts(), ...a); }
  warn(...a: any[])  { if (this.level !== 'silent') console.warn(`[${this.prefix}][warn]`, this.ts(), ...a); }
  error(...a: any[]) { console.error(`[${this.prefix}][error]`, this.ts(), ...a); }
  debug(...a: any[]) { if (this.level === 'debug') console.debug(`[${this.prefix}][debug]`, this.ts(), ...a); }

  start(span: string) {
    const t0 = Date.now();
    this.info(`▶ ${span} - start`);
    return {
      end: (ok = true, extra?: Record<string, any>) => {
        const ms = Date.now() - t0;
        const payload = extra ? ` | ${JSON.stringify(extra)}` : '';
        if (ok) this.info(`✓ ${span} - end (${ms}ms)${payload}`);
        else this.warn(`✗ ${span} - end (${ms}ms)${payload}`);
      }
    };
  }
}