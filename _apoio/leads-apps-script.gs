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
// Colunas novas (ex.: Faturamento) são criadas sozinhas no cabeçalho, na posição certa.

const ABA = 'Leads';
const HORAS_SEM_DUPLICAR = 24;   // mesmo WhatsApp dentro desse prazo não vira linha nova
const N8N_WEBHOOK = '';          // opcional (depois): URL do webhook do n8n que avisa o comercial

const CABECALHO = [
  'Data e hora', 'Nome', 'Função', 'WhatsApp', 'Instagram', 'Cidade', 'UF', 'Já anunciou', 'Faturamento',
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

  const valores = {
    'Data e hora': new Date(),
    'Nome': limpa(d.nome, 80),
    'Função': limpa(d.funcao, 40),
    'WhatsApp': tel,
    'Instagram': limpa(d.instagram, 40),
    'Cidade': limpa(d.cidade, 60),
    'UF': limpa(d.uf, 2),
    'Já anunciou': limpa(d.ja_anunciou, 5),
    'Faturamento': limpa(d.faturamento, 40),
    'Criativo': criativo,
    'Plataforma': plataforma,
    'utm_source': limpa(d.utm_source, 100),
    'utm_medium': limpa(d.utm_medium, 100),
    'utm_campaign': limpa(d.utm_campaign, 200),
    'utm_content': limpa(d.utm_content, 200),
    'utm_term': limpa(d.utm_term, 200),
    'fbclid': limpa(d.fbclid, 300),
    'gclid': limpa(d.gclid, 300),
    'Página': limpa(d.pagina, 100),
    'Status': 'Novo'
  };
  // Grava pelo nome da coluna: a ordem das colunas na planilha pode mudar sem desalinhar nada
  const cab = cabecalhoAtual(sheet);
  sheet.appendRow(cab.map(h => h in valores ? valores[h] : ''));
  const colData = cab.indexOf('Data e hora') + 1;
  if (colData) sheet.getRange(sheet.getLastRow(), colData).setNumberFormat('dd/MM/yyyy HH:mm');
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
  const cab = cabecalhoAtual(sheet);
  const cData = cab.indexOf('Data e hora'), cTel = cab.indexOf('WhatsApp');
  if (cData < 0 || cTel < 0) return false;
  const inicio = Math.max(2, ultima - 300);
  const linhas = sheet.getRange(inicio, 1, ultima - inicio + 1, cab.length).getValues()
    .map(r => [r[cData], r[cTel]]);
  const limite = Date.now() - HORAS_SEM_DUPLICAR * 3600 * 1000;
  const alvo = String(telefone).replace(/\D/g, '');
  return linhas.some(r => r[0] instanceof Date && r[0].getTime() > limite &&
    String(r[1]).replace(/\D/g, '') === alvo);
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

// Lê o cabeçalho e cria as colunas que faltarem (ex.: "Faturamento"), na posição certa
function cabecalhoAtual(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  let cab = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (cab.every(h => !h)) {
    sheet.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO]);
    return CABECALHO.slice();
  }
  CABECALHO.forEach((h, i) => {
    if (cab.indexOf(h) >= 0) return;
    const anterior = i > 0 ? cab.indexOf(CABECALHO[i - 1]) : -1;
    if (anterior >= 0) sheet.insertColumnAfter(anterior + 1); else sheet.insertColumnBefore(1);
    const pos = anterior + 2;
    sheet.getRange(1, pos).setValue(h).setFontWeight('bold').setBackground('#18161f').setFontColor('#ffffff');
    cab.splice(pos - 1, 0, h);
  });
  return cab;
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
  const cab = cabecalhoAtual(sheet);
  sheet.getRange(1, 1, 1, cab.length).setFontWeight('bold').setBackground('#18161f').setFontColor('#ffffff');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(2);
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).setAllowInvalid(false).build();
  sheet.getRange(2, cab.indexOf('Status') + 1, sheet.getMaxRows() - 1, 1).setDataValidation(regra);
  sheet.autoResizeColumns(1, cab.length);
  Logger.log('Planilha configurada.');
}

// Teste manual: Executar > testar (grava uma linha de teste; apague depois)
function testar() {
  Logger.log(gravarLead({
    nome: 'Teste', funcao: 'Proprietário(a)', telefone: '(17) 90000-0000', instagram: '@motelteste',
    cidade: 'Cedral', uf: 'SP', ja_anunciou: 'Não', faturamento: 'De R$ 50 mil a R$ 100 mil', pagina: '/teste',
    utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'teste', utm_content: 'm1'
  }));
}
