// Minimal Node built-in ambient declarations so `tsc -p .` passes without committing node_modules/@types/node.
declare namespace NodeJS {
  interface ProcessEnv {
    [key: string]: string | undefined
  }
  interface Process {
    readonly env: ProcessEnv
    readonly platform: string
  }
}

declare var process: NodeJS.Process

declare module 'node:child_process' {
  export interface ExecFileOptions {
    timeout?: number
    maxBuffer?: number
    encoding?: string
    shell?: boolean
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
  export function existsSync(path: string): boolean
}
