/** Class names for the app's common surfaces, inputs and pills. */
export const appTokens = {
  surface:
    'rounded-2xl border border-slate-200/80 bg-white/90 shadow-[0_8px_28px_rgba(15,23,42,0.06)] backdrop-blur-sm transition-[background-color,border-color,box-shadow] dark:border-slate-700/80 dark:bg-slate-900/90 dark:shadow-[0_12px_30px_rgba(2,6,23,0.45)] sm:rounded-[28px]',
  surfaceSoft:
    'rounded-2xl border border-slate-200/80 bg-slate-50/85 shadow-[0_6px_20px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-[background-color,border-color,box-shadow] dark:border-slate-700/80 dark:bg-slate-800/85 dark:shadow-[0_10px_24px_rgba(2,6,23,0.35)] sm:rounded-[24px]',
  input:
    'rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm transition-[background-color,border-color,box-shadow] focus:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100/80 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500/70 dark:focus:ring-blue-900/40',
  pill: 'rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-sm text-slate-600 shadow-sm transition-[background-color,border-color,box-shadow] dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-300',
  pageShell:
    'min-h-screen w-full bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.15),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(168,85,247,0.14),_transparent_32%),linear-gradient(140deg,_rgba(248,250,252,0.96),_rgba(241,245,249,0.9))] px-4 pb-4 pt-0 text-slate-800 transition-colors sm:py-10 dark:bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.24),_transparent_32%),radial-gradient(circle_at_top_right,_rgba(217,70,239,0.17),_transparent_30%),linear-gradient(140deg,_rgba(2,6,23,0.98),_rgba(15,23,42,0.92))] dark:text-slate-100',
} as const
