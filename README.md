# LP Zenith · Motéis

Landing page de captação de donos de motel (tráfego pago Zenith). Página única, mobile first,
com formulário em etapas que grava o lead numa planilha Google via Apps Script.

## Arquivos
- `index.html` — a página (HTML/CSS/JS num arquivo só).
- `obrigado/index.html` — página de obrigado (`/obrigado/`), para onde o formulário redireciona. `noindex`.
- `_apoio/leads-apps-script.gs` — Apps Script da planilha "Zenith Motéis - Leads LP" (não é publicado pelo Pages).
- `_apoio/gtm-zenith-moteis.json` — contêiner GTM para importar: Meta Pixel base + evento Lead.

## Configuração no `index.html`
- `LEADS_ENDPOINT`: URL `/exec` da implantação do Apps Script (já configurada).
- GTM: `GTM-WFQ8DDDL`, no `<head>` do `index.html` e do `obrigado/index.html`.

## Fluxo do lead
1. Botão → pop-up (função, já anunciou, faturamento, cidade/UF, Instagram, nome + WhatsApp).
2. No envio: `navigator.sendBeacon` para o Apps Script (grava na aba Leads, ignora o mesmo WhatsApp em 24h)
   e guarda um registro temporário na sessão → redireciona para `obrigado/`.
3. Em `obrigado/`: lê o registro, faz `dataLayer.push({event: "lead_diagnostico", event_id, user_data})` e apaga o registro.
   O GTM dispara o Lead do Pixel. Recarregar ou abrir `/obrigado/` direto não conta lead.
4. Em `obrigado/` há um botão para o WhatsApp do comercial (+55 17 99165-8156) com mensagem pronta
   (nome, @ do motel, cidade/UF). O clique gera `dataLayer` `clique_whatsapp_obrigado`.

UTMs (`utm_*`), `fbclid` e `gclid` vão para a planilha; `utm_content` m1–m5 vira a coluna "Criativo".
Para conversão por URL no Meta/Google, também dá para usar a visita a `/obrigado/`.

## Publicação
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.
