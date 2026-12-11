import Link from "next/link";

export function Encabezado({ hogar }: { hogar?: string }) {
  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="font-semibold">
          Finanzas en Pareja{hogar && <span className="text-slate-400 font-normal"> · {hogar}</span>}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/puesta-en-marcha" className="text-slate-600 hover:text-slate-900">
            Puesta en marcha
          </Link>
          <form action="/auth/salir" method="post">
            <button className="text-slate-500 hover:text-slate-900">Salir</button>
          </form>
        </nav>
      </div>
    </header>
  );
}
