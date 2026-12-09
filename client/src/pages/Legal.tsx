import { PageHead } from "@/components/ui-vants";
import privacidad from "@/content/privacidad.html?raw";
import terminos from "@/content/terminos.html?raw";
import eula from "@/content/eula.html?raw";

/** Textos legales vigentes (actualizados el 9 de diciembre de 2026), migrados como contenido estático. */
const DOCS = {
  privacidad: { t: "Política de privacidad", html: privacidad },
  terminos: { t: "Términos de servicio", html: terminos },
  eula: { t: "Licencia de software (EULA)", html: eula },
};

export default function Legal({ doc }: { doc: keyof typeof DOCS }) {
  const d = DOCS[doc];
  return (
    <>
      <PageHead eyebrow="Legal · Última actualización: 9 de diciembre de 2026" title={d.t} />
      <article className="wrap legal pb-20" dangerouslySetInnerHTML={{ __html: d.html }} />
    </>
  );
}
