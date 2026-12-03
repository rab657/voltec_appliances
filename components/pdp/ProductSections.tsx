import WhatsAppButton from "@/components/WhatsAppButton";

// Product page sections below the hero (redesign, 2026-12-03). Server-rendered;
// every string arrives translated. Order (Raheel): full specs right under the
// hero for every model, then key features, then the extras.

const toUrl = (s: string) => (s.startsWith("/") || s.startsWith("http") ? s : `/${s}`);

export function SpecsSection({
  eyebrow,
  title,
  specs,
  download,
}: {
  eyebrow: string;
  title: string;
  specs: [string, string][];
  download?: { href: string; label: string };
}) {
  return (
    <section className="p2-sec p2-specs" id="specs">
      <div className="p2-head">
        <div>
          <p className="p2-eye mono">— {eyebrow}</p>
          <h2 className="p2-h2">{title}</h2>
        </div>
        {download && (
          <a className="p2-ghost is-dark p2-dl" href={toUrl(download.href)} target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12m0 0l-5-5m5 5l5-5M5 20h14" /></svg>
            {download.label}
          </a>
        )}
      </div>
      <dl className="p2-table">
        {specs.map(([k, v]) => (
          <div className="p2-row" key={k}>
            <dt dir="auto">{k}</dt>
            <dd dir="auto">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function FeaturesSection({ eyebrow, title, cards }: { eyebrow: string; title: string; cards: { title: string; text?: string }[] }) {
  if (!cards.length) return null;
  return (
    <section className="p2-sec">
      <p className="p2-eye mono">— {eyebrow}</p>
      <h2 className="p2-h2">{title}</h2>
      <div className="p2-feats">
        {cards.map((c) => (
          <div className="p2-feat" key={c.title}>
            <h3 dir="auto">{c.title}</h3>
            {c.text && <p dir="auto">{c.text}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProblemSection({
  eyebrow,
  title,
  problems,
  fixLabel,
  fix,
}: {
  eyebrow: string;
  title: string;
  problems: { when?: string; title: string; text: string }[];
  fixLabel: string;
  fix?: string;
}) {
  if (!problems.length) return null;
  return (
    <section className="p2-sec">
      <p className="p2-eye mono">— {eyebrow}</p>
      <h2 className="p2-h2">{title}</h2>
      <div className="p2-cards">
        {problems.map((p) => (
          <div className="p2-card" key={p.title}>
            {p.when && <b className="mono p2-when" dir="auto">{p.when}</b>}
            <h3 dir="auto">{p.title}</h3>
            <p dir="auto">{p.text}</p>
          </div>
        ))}
      </div>
      {fix && (
        <p className="p2-fix" dir="auto">
          <b>{fixLabel}</b> {fix}
        </p>
      )}
    </section>
  );
}

export function ExtraSection({ title, cards }: { title: string; cards: { title: string; text: string }[] }) {
  return (
    <section className="p2-sec">
      <h2 className="p2-h2">{title}</h2>
      <div className="p2-cards">
        {cards.map((c) => (
          <div className="p2-card" key={c.title}>
            <h3 className="p2-big" dir="auto">{c.title}</h3>
            <p dir="auto">{c.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LiveSection({
  eyebrow,
  title,
  text,
  stats,
  video,
}: {
  eyebrow: string;
  title: string;
  text: string;
  stats?: [string, string][];
  video: { src: string; poster?: string };
}) {
  return (
    <section className="p2-sec p2-live" id="live">
      <video className="p2-video" src={toUrl(video.src)} poster={video.poster && toUrl(video.poster)} controls playsInline preload="none" />
      <div>
        <p className="p2-eye mono">— {eyebrow}</p>
        <h2 className="p2-h2" dir="auto">{title}</h2>
        <p className="p2-text" dir="auto">{text}</p>
        {stats && stats.length > 0 && (
          <div className="p2-stats">
            {stats.map(([v, l]) => (
              <div key={l}>
                <b dir="auto">{v}</b>
                <span dir="auto">{l}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function FaqSection({ title, faqs }: { title: string; faqs: { q: string; a: string }[] }) {
  if (!faqs.length) return null;
  return (
    <section className="p2-sec p2-faq">
      <h2 className="p2-h2">{title}</h2>
      <div className="p2-qs">
        {faqs.map((f, i) => (
          <details key={f.q} open={i === 0}>
            <summary dir="auto">{f.q}</summary>
            <p dir="auto">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function AskBand({
  title,
  line,
  waLabel,
  waName,
  callLabel,
  phoneHref,
}: {
  title: string;
  line: string;
  waLabel: string;
  waName: string;
  callLabel: string;
  phoneHref: string;
}) {
  return (
    <section className="p2-band">
      <div>
        <h2>{title}</h2>
        <p>{line}</p>
      </div>
      <div className="p2-band-ctas">
        <WhatsAppButton productName={waName} from="pdp-band" className="p2-band-wa">
          {waLabel}
        </WhatsAppButton>
        <a className="p2-band-call" href={phoneHref}>
          {callLabel}
        </a>
      </div>
    </section>
  );
}
