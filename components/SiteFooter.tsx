import Link from "next/link";
import { SITE } from "@/lib/site";
import { MEDICAL_PAGES } from "@/lib/medical-pages";
import { getT } from "@/lib/i18n-server";

export default async function SiteFooter() {
  const t = await getT();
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
          <div>
            <h4>{t("foot.products")}</h4>
            <ul>
              <li>
                <Link href="/products?range=svc">{t("foot.igbt")}</Link>
              </li>
              <li>
                <Link href="/products?cat=cells">{t("foot.cells")}</Link>
              </li>
              <li>
                <Link href="/products?cat=industrial">{t("foot.industrial")}</Link>
              </li>
              <li>
                <Link href="/products?cat=stabilizers">{t("foot.homeavr")}</Link>
              </li>
              <li>
                <Link href="/products?cat=parts">{t("foot.parts")}</Link>
              </li>
              <li>
                <Link href="/voltage-stabilizer-price-in-pakistan">Stabilizer price list</Link>
              </li>
              <li>
                <Link href="/stabilizer-for-solar-inverter">Stabilizer for solar inverter</Link>
              </li>
            </ul>
          </div>
          {/* Site-wide internal links to the medical cluster (2026-11-18): Google had not
              found the /medical/[slug] pages because nothing linked to them. */}
          <div>
            <h4>Medical equipment</h4>
            <ul>
              {MEDICAL_PAGES.map((p) => (
                <li key={p.slug}>
                  <Link href={`/medical/${p.slug}`}>{p.nav}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>{t("foot.company")}</h4>
            <ul>
              <li>
                <Link href="/medical">{t("foot.medical")}</Link>
              </li>
              <li>
                <Link href="/about">{t("foot.about")}</Link>
              </li>
              <li>
                <Link href="/blog">{t("foot.blog")}</Link>
              </li>
              <li>
                <Link href="/pre-order">{t("foot.preorder")}</Link>
              </li>
              <li>
                <Link href="/admin">{t("foot.editor")}</Link>
              </li>
              <li>
                <Link href="/contact">{t("foot.contact")}</Link>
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
            <Link href="/privacy">Privacy Policy</Link>
            <span>{SITE.cities.join(" · ")}</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
