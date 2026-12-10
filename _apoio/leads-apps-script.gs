/** @OnlyCurrentDoc */
// Zenith Motéis · recebe os leads da LP e grava na aba "Leads".
// Mesma mecânica da LP do Divine (sendBeacon -> doPost).
//
// INSTALAÇÃO (uma vez):
// 1. Na planilha: Extensões > Apps Script. Apague o que houver e cole este arquivo.
// 2. No seletor de funções escolha "configurar" e clique em Executar (autorize).
//    Isso renomeia a aba para "Leads", formata o cabeçalho e cria a lista de Status.
// 3. Implantar > Nova implantação > Tipo: App da Web
//      Executar como: Eu  |  Quem pode acessar: Qualquer pessoa
// 4. Copie a URL que termina em /exec e cole em LEADS_ENDPOINT no index.html.
// 5. Abra a URL /exec no navegador: deve aparecer "Endpoint de leads funcionando".
// Ao alterar este código depois: Implantar > Gerenciar implantações > Editar > Nova versão.

const ABA = 'Leads';
const HORAS_SEM_DUPLICAR = 24;   // mesmo WhatsApp dentro desse prazo não vira linha nova
const N8N_WEBHOOK = '';          // opcional (depois): URL do webhook do n8n que avisa o comercial

const CABECALHO = [
  'Data e hora', 'Nome', 'Função', 'WhatsApp', 'Instagram', 'Cidade', 'UF', 'Já anunciou',
  'Criativo', 'Plataforma', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'fbclid', 'gclid', 'Página', 'Status', 'Responsável', 'Observações'
];
const STATUS = ['Novo', 'Em contato', 'Diagnóstico agendado', 'Diagnóstico feito', 'Proposta enviada', 'Fechado', 'Perdido', 'Sem resposta'];
const CRIATIVOS = { m1: 'm1 · Semana ociosa', m2: 'm2 · Quiz', m3: 'm3 · Viajantes', m4: 'm4 · Período do dia', m5: 'm5 · Reservas' };

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const r = gravarLead(d);
    if (r === 'ok') avisarN8n(d);
    return ContentService.createTextOutput(r);
  } catch (err) {
    return ContentService.createTextOutput('erro: ' + err);
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('Endpoint de leads funcionando ✅');
}

function gravarLead(d) {
  const sheet = aba();
  const tel = limpa(d.telefone, 20);
  if (!tel || !limpa(d.nome, 1)) return 'incompleto';
  if (jaRegistrado(sheet, tel)) return 'duplicado';

  const origem = String(d.utm_source || '').toLowerCase();
  let plataforma = 'Orgânico';
  if (d.gclid || ['google', 'gads', 'adwords'].includes(origem)) plataforma = 'Google';
  else if (d.fbclid || ['facebook', 'instagram', 'meta', 'fb', 'ig'].includes(origem)) plataforma = 'Meta';
  else if (origem) plataforma = 'Outro';

  const m = String(d.utm_content || '').toLowerCase().match(/m[1-5]/);
  const criativo = m ? CRIATIVOS[m[0]] : '';

  sheet.appendRow([
    new Date(),
    limpa(d.nome, 80),
    limpa(d.funcao, 40),
    tel,
    limpa(d.instagram, 40),
    limpa(d.cidade, 60),
    limpa(d.uf, 2),
    limpa(d.ja_anunciou, 5),
    criativo,
    plataforma,
    limpa(d.utm_source, 100),
    limpa(d.utm_medium, 100),
    limpa(d.utm_campaign, 200),
    limpa(d.utm_content, 200),
    limpa(d.utm_term, 200),
    limpa(d.fbclid, 300),
    limpa(d.gclid, 300),
    limpa(d.pagina, 100),
    'Novo', '', ''
  ]);
  sheet.getRange(sheet.getLastRow(), 1).setNumberFormat('dd/MM/yyyy HH:mm');
  return 'ok';
}

// Texto simples, curto, e sem virar fórmula na planilha (=, +, -, @ no início)
function limpa(v, max) {
  let s = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(s) && !/^@[a-z0-9._]+$/i.test(s)) s = "'" + s;
  return s;
}

function jaRegistrado(sheet, telefone) {
  const ultima = sheet.getLastRow();
  if (ultima < 2) return false;
  const inicio = Math.max(2, ultima - 300);
  const linhas = sheet.getRange(inicio, 1, ultima - inicio + 1, 4).getValues();
  const limite = Date.now() - HORAS_SEM_DUPLICAR * 3600 * 1000;
  const alvo = String(telefone).replace(/\D/g, '');
  return linhas.some(r => r[0] instanceof Date && r[0].getTime() > limite &&
    String(r[3]).replace(/\D/g, '') === alvo);
}

function avisarN8n(d) {
  if (!N8N_WEBHOOK) return;
  try {
    UrlFetchApp.fetch(N8N_WEBHOOK, {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify(d), muteHttpExceptions: true
    });
  } catch (e) { /* aviso falhou, lead já está salvo */ }
}

function aba() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(ABA) || ss.getSheets()[0];
}

// Rode uma vez pelo editor (Executar > configurar)
function configurar() {
  SpreadsheetApp.getActiveSpreadsheet().setSpreadsheetTimeZone('America/Sao_Paulo'); // horário de Brasília
  const sheet = aba();
  sheet.setName(ABA);
  sheet.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO])
    .setFontWeight('bold').setBackground('#18161f').setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(2);
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).setAllowInvalid(false).build();
  sheet.getRange(2, 19, sheet.getMaxRows() - 1, 1).setDataValidation(regra);
  sheet.autoResizeColumns(1, CABECALHO.length);
  Logger.log('Planilha configurada.');
}

// Teste manual: Executar > testar (grava uma linha de teste; apague depois)
function testar() {
  Logger.log(gravarLead({
    nome: 'Teste', funcao: 'Proprietário(a)', telefone: '(17) 90000-0000', instagram: '@motelteste',
    cidade: 'Cedral', uf: 'SP', ja_anunciou: 'Não', pagina: '/teste',
    utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'teste', utm_content: 'm1'
  }));
}
