# LP Zenith · Motéis

Landing page de captação de donos de motel (tráfego pago Zenith). Página única, mobile first,
com formulário em etapas que grava o lead numa planilha Google via Apps Script.

## Arquivos
- `index.html` — a página (HTML/CSS/JS num arquivo só).
- `_apoio/leads-apps-script.gs` — Apps Script da planilha "Zenith Motéis - Leads LP" (não é publicado pelo Pages).
- `_apoio/gtm-zenith-moteis.json` — contêiner GTM para importar: Meta Pixel base + evento Lead.

## Configuração no `index.html`
- `LEADS_ENDPOINT`: URL `/exec` da implantação do Apps Script.
- ID do GTM: no script do `<head>`, troque `''` por `'GTM-XXXXXXX'`.

## Fluxo do lead
Botão → pop-up (função, já anunciou, cidade/UF, Instagram, nome + WhatsApp) →
`navigator.sendBeacon` para o Apps Script (grava na aba Leads, ignora o mesmo WhatsApp em 24h)
+ `dataLayer.push({event: "lead_diagnostico", event_id})` → GTM dispara o Lead do Pixel.
UTMs (`utm_*`), `fbclid` e `gclid` vão junto; `utm_content` m1–m5 vira a coluna "Criativo".

## Publicação
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.
