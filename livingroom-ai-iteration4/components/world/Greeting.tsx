/**
 * "Good evening, Caiyue" — in the *visitor's* local time.
 * The server renders a neutral default and an inline script swaps in the right
 * part of day before first paint (no hydration flash; see Next.js
 * "Preventing flash before hydration" guide).
 */
export function Greeting({ name }: { name: string }) {
  const script = `(function(){var h=new Date().getHours();var p=h<5?"Good night":h<12?"Good morning":h<18?"Good afternoon":"Good evening";var el=document.getElementById("lr-greeting");if(el)el.textContent=p;})()`;
  return (
    <h1 className="text-[2.1rem] leading-tight text-ink sm:text-[2.6rem]">
      <span id="lr-greeting" suppressHydrationWarning>
        Good evening
      </span>
      , {name}
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </h1>
  );
}
