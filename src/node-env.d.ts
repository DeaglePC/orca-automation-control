// Minimal Node built-in ambient declarations so `tsc -p .` passes without committing node_modules/@types/node.
declare namespace NodeJS {
  type Platform =
    | 'aix'
    | 'android'
    | 'darwin'
    | 'freebsd'
    | 'haiku'
    | 'linux'
    | 'openbsd'
    | 'sunos'
    | 'win32'
    | 'cygwin'
    | 'netbsd'
    | (string & {})

  interface ProcessEnv {
    [key: string]: string | undefined
  }
  interface ProcessVersions {
    readonly bun?: string
    readonly node?: string
    [key: string]: string | undefined
  }
  interface Process {
    readonly env: ProcessEnv
    readonly platform: Platform
    readonly execPath: string
    readonly connected?: boolean
    readonly versions?: ProcessVersions
    cwd(): string
  }
}

declare var process: NodeJS.Process

declare module 'node:child_process' {
  export interface ExecFileOptions {
    timeout?: number
    maxBuffer?: number
    encoding?: string
    shell?: boolean
    windowsHide?: boolean
    env?: NodeJS.ProcessEnv
    signal?: AbortSignal
  }
  export interface ExecFileException extends Error {
    code?: string | number | null
    killed?: boolean
    signal?: string | null
    stdout?: string
    stderr?: string
  }
  export function execFile(
    file: string,
    args: readonly string[],
    options: ExecFileOptions,
    callback: (error: ExecFileException | null, stdout: string, stderr: string) => void
  ): unknown
}

declare module 'node:fs' {
  export interface Stats {
    isFile(): boolean
    isDirectory(): boolean
  }
  export function existsSync(path: string): boolean
  export function statSync(path: string): Stats
  export function mkdirSync(path: string, options?: { recursive?: boolean }): string | undefined
  export function mkdtempSync(prefix: string): string
  export function writeFileSync(path: string, data: string, encoding?: string): void
  export function chmodSync(path: string, mode: number): void
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void
}

declare module 'node:os' {
  export function tmpdir(): string
}

declare module 'node:path' {
  export function join(...paths: string[]): string
  export function resolve(...paths: string[]): string
  export function dirname(p: string): string
  export function isAbsolute(p: string): boolean
  const pathDefault: {
    join: typeof join
    resolve: typeof resolve
    dirname: typeof dirname
    isAbsolute: typeof isAbsolute
  }
  export default pathDefault
}
