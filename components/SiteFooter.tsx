import Link from "next/link";
import { SITE } from "@/lib/site";
import { MEDICAL_PAGES } from "@/lib/medical-pages";
import { getT, getContent } from "@/lib/i18n-server";

export default async function SiteFooter() {
  const t = await getT();
  const { lc } = await getContent();
  return (
    <footer className="site">
      <div className="container">
        <div className="foot-grid">
          <div className="brand-col">
            <h2>
              Voltec<em style={{ fontStyle: "italic" }}>.</em>
            </h2>
            <p>{t("foot.blurb")}</p>
          </div>
          {/* Footer columns (Raheel, 2026-12-04): Products · Solutions · Company ·
              Reach us. The medical pages stay linked site-wide (under Solutions) —
              Google had not found them while nothing linked to them (2026-11-18). */}
          <div>
            <h4>{t("foot.products")}</h4>
            <ul>
              <li>
                <Link href="/products?range=svc">{t("foot.igbt")}</Link>
              </li>
              <li>
                <Link href="/products?range=industrial">{t("foot.industrial")}</Link>
              </li>
              <li>
                <Link href="/products?cat=cells">{t("foot.cells")}</Link>
              </li>
              <li>
                <Link href="/products?cat=parts">{t("foot.parts")}</Link>
              </li>
              <li>
                <Link href="/products">{t("nav.viewAll")}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>{t("nav.solutions")}</h4>
            <ul>
              <li>
                <Link href="/stabilizer-for-solar-inverter">{t("mn.sol.solar.t")}</Link>
              </li>
              <li>
                <Link href="/ac">{t("mn.sol.home.t")}</Link>
              </li>
              <li>
                <Link href="/industrial/3-phase-servo-stabilizer">{t("mn.sol.ind.t")}</Link>
              </li>
              <li>
                <Link href="/medical">{t("foot.medical")}</Link>
              </li>
              {MEDICAL_PAGES.filter((p) => p.slug !== "igbt-scr-custom-order").map((p) => (
                <li key={p.slug}>
                  <Link href={`/medical/${p.slug}`}>{lc(p.nav)}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="foot-company">
            <h4>{t("foot.company")}</h4>
            <ul>
              <li>
                <Link href="/about">{t("foot.about")}</Link>
              </li>
              <li>
                <Link href="/blog">{t("foot.blog")}</Link>
              </li>
              <li>
                <Link href="/voltage-stabilizer-price-in-pakistan">{t("mn.res.prices.t")}</Link>
              </li>
              <li>
                <Link href="/contact">{t("foot.contact")}</Link>
              </li>
              <li>
                <Link href="/pre-order">{t("foot.preorder")}</Link>
              </li>
              <li>
                <Link href="/admin">{t("foot.editor")}</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>{t("foot.reach")}</h4>
            <ul>
              <li>{SITE.email}</li>
              <li>PK {SITE.phoneDisplay}</li>
              <li>Showroom {SITE.phoneStoreDisplay}</li>
              <li>Dubai {SITE.phoneUae}</li>
              <li>WeChat: {SITE.wechat}</li>
            </ul>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} Voltec Appliances Global</span>
          <span style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Link href="/warranty-returns">Warranty &amp; returns</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <span>{SITE.cities.join(" · ")}</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
