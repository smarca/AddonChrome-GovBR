/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-calendario-feriados.js
- Hash: e6361baeba5954fa3de1d9f623065084
- Sign: a89b323a5e254a8b6aa2b31191e15a10ddd0a45746be3f1a4cba0e7c891b439f
- ============================================================================ */

/*
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-calendario-feriados.js
 * - Classe Exportada: LibCalendarioFeriados (self.JusGovLibCalendarioFeriados / self.JusGovInstanciaCalendarioFeriados) extends BaseModulo
 * - Responsabilidade: Dias úteis (ehDiaUtil, proximoDiaUtil, somarDiasUteis, contarDiasUteisEntre) e tabela
 *   externa priorizada de feriados (src/cfg/calendario-feriados.json), parser RFC 5545 local de .ics (DEC-17),
 *   cache chrome.storage.local, atualização manual/anual/online opt-in HTTPS, CRUD em Outros/Pessoal,
 *   exportar/importar JSON e auto-registro WIT (ROOT-22 Safe-Delete).
 * - Referências: FEAT-168, DEC-17, ADR-191, ROOT-00, ROOT-21, ROOT-22, ROOT-38, ENG-00, ENG-03, ENG-14.
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(root);
    } else {
        /* ENG-03: Guarda de idempotência preservando tabela hidratada e cache em re-injeções */
        if (root && typeof root.JusGovLibCalendarioFeriados === 'function') return;
        const Cls = factory(root);
        root.JusGovLibCalendarioFeriados = Cls;
        if (!root.JusGovInstanciaCalendarioFeriados) { try { root.JusGovInstanciaCalendarioFeriados = new Cls(); } catch (_) { } }
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const BasePai = (root && typeof root.JusGovBaseModulo === 'function')
        ? root.JusGovBaseModulo
        : class BaseFallback { constructor(n) { this._nome = n || 'LibCalendarioFeriados'; } inicializar() { return true; } destruir() { return true; } };

    const CHAVE_STORAGE = 'jusgovCalendarioFeriadosEstadoV1';
    const CAMINHO_JSON = 'src/cfg/calendario-feriados.json';
    const MAX_PASSOS = 20000;
    const MAX_DIAS_ICS = 60;
    const LIMITE_BYTES_ICS = 2 * 1024 * 1024;

    const NULL_CALENDARIO = Object.freeze({
        inicializar: async () => false,
        consultarFeriado: () => ({ ehFeriado: false, dataIso: '', feriados: [] }),
        ehFeriado: () => false, ehFimDeSemana: () => false, ehDiaUtil: () => true,
        proximoDiaUtil: () => '', somarDiasUteis: () => '', contarDiasUteisEntre: () => 0, listarFeriadosEntre: () => [],
        parsearIcsLocal: () => [], registrarFuncoesWit: () => 0
    });

    const _pad2 = (n) => String(Math.trunc(Number(n) || 0)).padStart(2, '0');
    const _limparCabJson = (raw) => String(raw || '').replace(/^\uFEFF/, '').replace(/^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*))+\s*/, '').trim();
    const _clonar = (v) => { try { return structuredClone(v); } catch (_) { return JSON.parse(JSON.stringify(v)); } };
    const _gerarId = () => (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') ? `pes_${crypto.randomUUID().slice(0, 8)}` : `pes_${Date.now().toString(36)}`;
    const _desescaparIcs = (t) => String(t || '').replace(/\\n/gi, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
    const _noIntervaloMmDd = (mmdd, ini, fim) => Boolean(mmdd && ini && fim && (ini <= fim ? (mmdd >= ini && mmdd <= fim) : (mmdd >= ini || mmdd <= fim)));
    const _validarMmDd = (mmdd) => /^\d{2}-\d{2}$/.test(String(mmdd || '')) && _validarIsoReal(`2024-${mmdd}`);

    /* Aritmética nativa de datas via Temporal.PlainDate (Chromium 159+) com fallback UTC */
    function _validarIsoReal(iso) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) { try { return Temporal.PlainDate.from(iso).toString() === iso; } catch (_) { return false; } }
        const [a, m, d] = iso.split('-').map(Number);
        const dt = new Date(Date.UTC(a, m - 1, d));
        return dt.getUTCFullYear() === a && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
    }

    function _normalizarDataIso(entrada = '') {
        if (entrada === null || entrada === undefined || entrada === '') {
            if (typeof Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function') return Temporal.Now.plainDateISO().toString();
            const h = new Date();
            return `${h.getFullYear()}-${_pad2(h.getMonth() + 1)}-${_pad2(h.getDate())}`;
        }
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate && entrada instanceof Temporal.PlainDate) return entrada.toString();
        if (entrada instanceof Date) return Number.isNaN(entrada.getTime()) ? '' : `${entrada.getUTCFullYear()}-${_pad2(entrada.getUTCMonth() + 1)}-${_pad2(entrada.getUTCDate())}`;
        const s = String(entrada).trim();
        const mBr = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (mBr) { const iso = `${mBr[3]}-${_pad2(mBr[2])}-${_pad2(mBr[1])}`; return _validarIsoReal(iso) ? iso : ''; }
        const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (mIso) { const iso = `${mIso[1]}-${mIso[2]}-${mIso[3]}`; return _validarIsoReal(iso) ? iso : ''; }
        const mComp = s.match(/^(\d{4})(\d{2})(\d{2})$/);
        if (mComp) { const iso = `${mComp[1]}-${mComp[2]}-${mComp[3]}`; return _validarIsoReal(iso) ? iso : ''; }
        return '';
    }

    function _somarDiasIso(iso, dias) {
        const n = Math.trunc(Number(dias) || 0);
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) { try { return Temporal.PlainDate.from(iso).add({ days: n }).toString(); } catch (_) { } }
        const [a, m, d] = iso.split('-').map(Number);
        const dt = new Date(Date.UTC(a, m - 1, d + n));
        return `${dt.getUTCFullYear()}-${_pad2(dt.getUTCMonth() + 1)}-${_pad2(dt.getUTCDate())}`;
    }

    function _diaSemanaIso(iso) {
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) { try { return Temporal.PlainDate.from(iso).dayOfWeek; } catch (_) { } }
        const [a, m, d] = iso.split('-').map(Number);
        const dow = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
        return dow === 0 ? 7 : dow;
    }

    function _diffDiasIso(isoA, isoB) {
        if (typeof Temporal !== 'undefined' && Temporal.PlainDate) { try { return Temporal.PlainDate.from(isoA).until(Temporal.PlainDate.from(isoB), { largestUnit: 'days' }).days; } catch (_) { } }
        const [a1, m1, d1] = isoA.split('-').map(Number), [a2, m2, d2] = isoB.split('-').map(Number);
        return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86400000);
    }

    class LibCalendarioFeriados extends BasePai {
        #tabelaBase = null;
        #estado = { optInIcsOnline: true, atualizacaoAnualAutomatica: false, atualizacaoMensalAutomatica: true, atualizacaoMensalPorCategoria: { nacional: true, forense: false }, ufEstadual: 'PI', ufMunicipal: 'PI', cidadeMunicipal: 'Parnaíba', categoriasHabilitadas: {}, datasDesabilitadas: {}, fontesIcsUrl: {}, fontesIcsPessoais: [], cacheIcsPorCategoria: {}, pessoal: [] };
        #cachePascoa = new Map();
        #promInit = null;
        #inicializado = false;
        #syncStorageAtivo = false;

        constructor() { super('LibCalendarioFeriados'); }
        static get NULL_OBJECT() { return NULL_CALENDARIO; }
        static normalizarDataIso(entrada) { return _normalizarDataIso(entrada); }

        /* Algoritmo Gregoriano de Meeus/Jones/Butcher para Páscoa */
        static calcularPascoa(anoBruto) {
            const ano = Math.trunc(Number(anoBruto));
            if (!Number.isFinite(ano) || ano < 1583 || ano > 4099) return '';
            const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
            const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
            const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
            const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
            const m = Math.floor((a + 11 * h + 22 * l) / 451);
            const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
            return `${ano}-${_pad2(mes)}-${_pad2(dia)}`;
        }

        static validarUrlIcsHttps(urlBruta) {
            const s = String(urlBruta || '').trim();
            if (!s) return { ok: false, motivo: 'url_vazia', url: '' };
            try {
                const u = new URL(s);
                if (u.protocol !== 'https:') return { ok: false, motivo: 'somente_https_permitido', url: '' };
                if (u.username || u.password) return { ok: false, motivo: 'credenciais_na_url_proibidas', url: '' };
                return { ok: true, url: u.toString() };
            } catch (_) { return { ok: false, motivo: 'url_invalida', url: '' }; }
        }

        /* Parser RFC 5545 local 100% texto puro (DEC-17 / ROOT-00) */
        static parsearIcsLocal(textoIcs, opcoes = {}) {
            const bruto = String(textoIcs || '');
            if (!bruto.trim() || bruto.length > LIMITE_BYTES_ICS) return [];
            const linhas = bruto.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').replace(/\r\n?/g, '\n').split('\n');
            const eventos = [];
            let emEv = false, ev = null;
            for (let i = 0; i < linhas.length; i++) {
                const ln = linhas[i].trim();
                if (!ln) continue;
                if (ln === 'BEGIN:VEVENT') { emEv = true; ev = { dtStart: '', dtEnd: '', dtEndMeiaNoite: false, summary: '', uid: '', rrule: '', status: '', ehDateOnly: false }; continue; }
                if (ln === 'END:VEVENT') {
                    if (emEv && ev && ev.dtStart && ev.status !== 'CANCELLED') {
                        const dtIni = _normalizarDataIso(ev.dtStart);
                        if (dtIni) {
                            const desc = _desescaparIcs(ev.summary) || 'Feriado';
                            if (/FREQ=YEARLY/i.test(ev.rrule || '')) {
                                eventos.push({ id: ev.uid || `ics_rec_${dtIni.slice(5)}`, mmdd: dtIni.slice(5), descricao: desc, recorrente: true, origem: 'ics' });
                            } else {
                                let diasTotal = 1;
                                const dtFim = ev.dtEnd ? _normalizarDataIso(ev.dtEnd) : '';
                                if (dtFim && dtFim > dtIni) {
                                    const diff = _diffDiasIso(dtIni, dtFim);
                                    diasTotal = Math.max(1, Math.min(MAX_DIAS_ICS, (ev.ehDateOnly || ev.dtEndMeiaNoite) ? diff : diff + 1));
                                }
                                for (let d = 0; d < diasTotal; d++) {
                                    const isoD = d === 0 ? dtIni : _somarDiasIso(dtIni, d);
                                    eventos.push({ id: `${ev.uid || 'ics'}_${isoD}`, data: isoD, descricao: desc, recorrente: false, origem: 'ics' });
                                }
                            }
                        }
                    }
                    emEv = false; ev = null; continue;
                }
                if (!emEv || !ev) continue;
                const sep = ln.indexOf(':');
                if (sep <= 0) continue;
                const cab = ln.slice(0, sep).toUpperCase(), val = ln.slice(sep + 1).trim(), prop = cab.split(';')[0];
                if (prop === 'DTSTART') { ev.dtStart = val.replace(/-/g, '').slice(0, 8); ev.ehDateOnly = cab.includes('VALUE=DATE') || /^\d{8}$/.test(val.replace(/-/g, '')); }
                else if (prop === 'DTEND') { ev.dtEnd = val.replace(/-/g, '').slice(0, 8); ev.dtEndMeiaNoite = /T000000Z?$/i.test(val); }
                else if (prop === 'SUMMARY') ev.summary = val;
                else if (prop === 'UID') ev.uid = val;
                else if (prop === 'RRULE') ev.rrule = val;
                else if (prop === 'STATUS') ev.status = val.toUpperCase();
            }
            const anoF = opcoes && opcoes.ano ? Number(opcoes.ano) : 0;
            return anoF > 0 ? eventos.filter((e) => e.recorrente || (e.data && Number(e.data.slice(0, 4)) === anoF)) : eventos;
        }

        parsearIcsLocal(textoIcs, opcoes = {}) { return LibCalendarioFeriados.parsearIcsLocal(textoIcs, opcoes); }
        #obterPascoa(ano) { if (!this.#cachePascoa.has(ano)) this.#cachePascoa.set(ano, LibCalendarioFeriados.calcularPascoa(ano)); return this.#cachePascoa.get(ano); }

        definirTabelaBase(tabelaObj) {
            if (tabelaObj && Array.isArray(tabelaObj.categorias)) { this.#tabelaBase = _clonar(tabelaObj); return true; }
            return false;
        }

        #garantirSyncStorage() {
            if (this.#syncStorageAtivo) return;
            try {
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
                    this.#syncStorageAtivo = true;
                    chrome.storage.onChanged.addListener((changes, area) => {
                        if (area === 'local' && changes && changes[CHAVE_STORAGE] && changes[CHAVE_STORAGE].newValue && typeof changes[CHAVE_STORAGE].newValue === 'object') {
                            this.#estado = Object.assign({}, this.#estado, _clonar(changes[CHAVE_STORAGE].newValue));
                        }
                    });
                }
            } catch (_) { }
        }

        async inicializar(forcar = false) {
            if (this.#inicializado && !forcar) return true;
            if (this.#promInit && !forcar) return this.#promInit;
            this.#promInit = (async () => {
                this.#garantirSyncStorage();
                const okTab = (this.#tabelaBase && this.#tabelaBase.versao !== 'fallback') ? true : await this.#carregarTabelaExterna();
                await this.#hidratarStorage();
                this.#inicializado = Boolean(okTab);
                return Boolean(okTab);
            })().finally(() => { this.#promInit = null; });
            return this.#promInit;
        }

        async #carregarTabelaExterna() {
            const ehContextoExtensao = (typeof location === 'undefined') || location.protocol === 'chrome-extension:';
            if (ehContextoExtensao) {
                try {
                    if (typeof fetch === 'function' && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
                        const r = await fetch(chrome.runtime.getURL(CAMINHO_JSON)).catch(() => null);
                        if (r && r.ok) {
                            const obj = JSON.parse(_limparCabJson(await r.text().catch(() => '')));
                            if (obj && Array.isArray(obj.categorias)) { this.#tabelaBase = obj; return true; }
                        }
                    }
                } catch (_) { }
            }
            try {
                if (typeof window !== 'undefined' && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    const resp = await this.#enviarSw({ acao: 'OBTER_JSON_ESTATICO', arquivo: 'calendario-feriados.json' });
                    if (resp && resp.ok && resp.dados && Array.isArray(resp.dados.categorias)) { this.#tabelaBase = resp.dados; return true; }
                }
            } catch (_) { }
            if (!this.#tabelaBase) this.#tabelaBase = { versao: 'fallback', categorias: [{ id: 'pessoal', nome: 'Outros / Pessoal', prioridade: 5, padrao: false, permiteCrud: true, habilitada: true, datasFixasRecorrentes: [], datasMoveisPascoa: [], intervalosRecorrentes: [], datasFixas: [] }] };
            return false;
        }

        /* Envia mensagem ao SW com timeout defensivo (4s) para impedir travamento da automacao em caso de falha IPC */
        #enviarSw(payload, timeoutMs = 4000) {
            if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return Promise.resolve(null);
            const envRt = (root && root.JusGovComunicador && typeof root.JusGovComunicador.enviarRuntimeSegura === 'function') ? root.JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
            return new Promise((res) => {
                let concluido = false;
                const concluir = (val) => { if (concluido) return; concluido = true; clearTimeout(tm); res(val); };
                const tm = setTimeout(() => concluir(null), Math.max(500, Number(timeoutMs) || 4000));
                try {
                    envRt('lib_calendario_feriados', payload, (d) => concluir((chrome.runtime && chrome.runtime.lastError) ? null : d));
                } catch (_) { concluir(null); }
            });
        }

        async #hidratarStorage() {
            try {
                let salvo = null;
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    const d = await chrome.storage.local.get([CHAVE_STORAGE]).catch(() => ({}));
                    salvo = d && d[CHAVE_STORAGE];
                } else if (typeof window !== 'undefined') {
                    const r = await this.#enviarSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'get', area: 'local', chaves: [CHAVE_STORAGE] });
                    salvo = r && r.ok && r.dados ? r.dados[CHAVE_STORAGE] : null;
                }
                if (salvo && typeof salvo === 'object') this.#estado = Object.assign({}, this.#estado, salvo);
            } catch (_) { }
        }

        async #persistirStorage() {
            try {
                const snap = _clonar(this.#estado);
                if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
                    await chrome.storage.local.set({ [CHAVE_STORAGE]: snap });
                    return true;
                }
                if (typeof window !== 'undefined') {
                    const r = await this.#enviarSw({ acao: 'OFFSCREEN_SW_STORAGE_BRIDGE', op: 'set', area: 'local', dados: { [CHAVE_STORAGE]: snap } });
                    return Boolean(r && r.ok);
                }
            } catch (_) { }
            return false;
        }

        #categoriasOrdenadas() {
            return ((this.#tabelaBase && Array.isArray(this.#tabelaBase.categorias)) ? this.#tabelaBase.categorias : [])
                .slice()
                .sort((a, b) => (a.prioridade !== undefined ? Number(a.prioridade) : 99) - (b.prioridade !== undefined ? Number(b.prioridade) : 99));
        }
        #catAtiva(cat) { const ov = this.#estado.categoriasHabilitadas; return (ov && typeof ov[cat.id] === 'boolean') ? ov[cat.id] : (cat.habilitada !== false); }
        #dataDesab(catId, itemId) { const mp = this.#estado.datasDesabilitadas && this.#estado.datasDesabilitadas[catId]; return Boolean(mp && mp[itemId] === true); }

        /* Consulta feriado por ordem estrita de prioridade (menor numero = maior prioridade, sem duplicacao na mesma data) */
        consultarFeriado(dataEntrada, opcoes = {}) {
            const iso = _normalizarDataIso(dataEntrada);
            if (!iso) return { ehFeriado: false, dataIso: '', feriados: [] };
            const ano = Number(iso.slice(0, 4)), mmdd = iso.slice(5, 10), pascoa = this.#obterPascoa(ano);
            const filtro = Array.isArray(opcoes && opcoes.categorias) ? new Set(opcoes.categorias) : null;
            const ufEst = String((this.#estado && this.#estado.ufEstadual) || 'PI').trim().toUpperCase();
            const ufMun = String((this.#estado && this.#estado.ufMunicipal) || 'PI').trim().toUpperCase();
            const cidMun = String((this.#estado && this.#estado.cidadeMunicipal) || 'Parnaíba').trim().toLowerCase();
            let vencedor = null;

            const cats = this.#categoriasOrdenadas();
            for (let ci = 0; ci < cats.length && !vencedor; ci++) {
                const cat = cats[ci];
                if (!cat || !this.#catAtiva(cat) || (filtro && !filtro.has(cat.id))) continue;
                const prio = cat.prioridade !== undefined ? Number(cat.prioridade) : 99;
                const tentar = (descricao, origem, itemId) => {
                    if (vencedor) return;
                    if (itemId && this.#dataDesab(cat.id, itemId)) return;
                    const NOMES_UF = { AC:'Acre', AL:'Alagoas', AP:'Amapá', AM:'Amazonas', BA:'Bahia', CE:'Ceará', DF:'Distrito Federal', ES:'Espírito Santo', GO:'Goiás', MA:'Maranhão', MT:'Mato Grosso', MS:'Mato Grosso do Sul', MG:'Minas Gerais', PA:'Pará', PB:'Paraíba', PR:'Paraná', PE:'Pernambuco', PI:'Piauí', RJ:'Rio de Janeiro', RN:'Rio Grande do Norte', RS:'Rio Grande do Sul', RO:'Rondônia', RR:'Roraima', SC:'Santa Catarina', SP:'São Paulo', SE:'Sergipe', TO:'Tocantins' };
                    const cidExib = String((this.#estado && this.#estado.cidadeMunicipal) || 'Parnaíba').trim();
                    const nomeCatExib = cat.id === 'nacional'
                        ? 'Nacional Brasil'
                        : (cat.id === 'estadual'
                            ? `Estadual ${NOMES_UF[ufEst] || ufEst}`
                            : (cat.id === 'municipal'
                                ? `Municipal ${cidExib}/${ufMun}`
                                : (cat.id === 'pessoal' ? 'Pessoal' : (cat.nome || cat.id))));
                    vencedor = { categoriaId: cat.id, categoriaNome: nomeCatExib, prioridade: prio, descricao: String(descricao || 'Feriado'), origem, itemId: itemId || '' };
                };
                const itemLocalidadeOk = (it) => {
                    if (!it) return false;
                    if (cat.id === 'estadual' && it.uf && String(it.uf).toUpperCase() !== ufEst) return false;
                    if (cat.id === 'municipal') {
                        if (it.uf && String(it.uf).toUpperCase() !== ufMun) return false;
                        if (it.cidade && String(it.cidade).trim().toLowerCase() !== cidMun) return false;
                    }
                    return true;
                };
                (cat.datasFixas || []).forEach((it) => { if (!vencedor && it && it.habilitada !== false && itemLocalidadeOk(it) && it.data === iso) tentar(it.descricao, 'tabela', it.id || iso); });
                (cat.datasFixasRecorrentes || []).forEach((it) => { if (!vencedor && it && it.habilitada !== false && itemLocalidadeOk(it) && it.mmdd === mmdd) tentar(it.descricao, 'tabela', it.id || mmdd); });
                if (!vencedor && pascoa) (cat.datasMoveisPascoa || []).forEach((it) => { if (!vencedor && it && it.habilitada !== false && _somarDiasIso(pascoa, Number(it.offsetDias || 0)) === iso) tentar(it.descricao, 'pascoa', it.id || `pascoa_${it.offsetDias}`); });
                if (!vencedor) (cat.intervalosRecorrentes || []).forEach((it) => { if (!vencedor && it && it.habilitada !== false && _noIntervaloMmDd(mmdd, it.inicio, it.fim)) tentar(it.descricao, 'intervalo', it.id || `${it.inicio}_${it.fim}`); });
                const cIcs = this.#estado.cacheIcsPorCategoria && this.#estado.cacheIcsPorCategoria[cat.id];
                if (!vencedor && cIcs && Array.isArray(cIcs.eventos)) cIcs.eventos.forEach((ev) => { if (!vencedor && ev && ((ev.recorrente && ev.mmdd === mmdd) || (!ev.recorrente && ev.data === iso))) tentar(ev.descricao, 'ics', ev.id || iso); });
                if (!vencedor && cat.id === 'pessoal' && Array.isArray(this.#estado.pessoal)) {
                    this.#estado.pessoal.forEach((it) => {
                        if (vencedor || !it || it.habilitada === false) return;
                        if (it.tipo === 'intervalo' && _noIntervaloMmDd(mmdd, it.inicio, it.fim)) tentar(it.descricao, 'pessoal', it.id);
                        else if (it.recorrente && it.mmdd === mmdd) tentar(it.descricao, 'pessoal', it.id);
                        else if (!it.recorrente && it.data === iso) tentar(it.descricao, 'pessoal', it.id);
                    });
                }
            }

            if (!vencedor) return { ehFeriado: false, dataIso: iso, feriados: [] };
            return { ehFeriado: true, dataIso: iso, categoriaId: vencedor.categoriaId, categoriaNome: vencedor.categoriaNome, prioridade: vencedor.prioridade, descricao: vencedor.descricao, origem: vencedor.origem, feriados: [vencedor] };
        }

        ehFeriado(data, opcoes = {}) { return this.consultarFeriado(data, opcoes).ehFeriado; }
        ehFimDeSemana(data) { const iso = _normalizarDataIso(data); if (!iso) return false; const dow = _diaSemanaIso(iso); return dow === 6 || dow === 7; }
        ehDiaUtil(data, considerarFeriados = true, opcoes = {}) {
            const iso = _normalizarDataIso(data);
            if (!iso || this.ehFimDeSemana(iso)) return false;
            return considerarFeriados === false ? true : !this.ehFeriado(iso, opcoes);
        }

        proximoDiaUtil(data, n = 1, considerarFeriados = true, opcoes = {}) {
            let cur = _normalizarDataIso(data);
            const qtd = Math.trunc(Number(n));
            if (!cur || !Number.isFinite(qtd)) return '';
            if (qtd === 0) {
                let g = 0;
                while (!this.ehDiaUtil(cur, considerarFeriados, opcoes) && g++ < MAX_PASSOS) cur = _somarDiasIso(cur, 1);
                return g <= MAX_PASSOS ? cur : '';
            }
            const passo = qtd > 0 ? 1 : -1;
            let rest = Math.abs(qtd), g = 0;
            while (rest > 0 && g++ < MAX_PASSOS) { cur = _somarDiasIso(cur, passo); if (this.ehDiaUtil(cur, considerarFeriados, opcoes)) rest--; }
            return rest === 0 ? cur : '';
        }

        somarDiasUteis(data, n = 1, considerarFeriados = true, opcoes = {}) { return this.proximoDiaUtil(data, n, considerarFeriados, opcoes); }

        contarDiasUteisEntre(dataInicio, dataFim, considerarFeriados = true, opcoes = {}) {
            const ini = _normalizarDataIso(dataInicio), fim = _normalizarDataIso(dataFim);
            if (!ini || !fim || ini === fim) return 0;
            const diff = _diffDiasIso(ini, fim);
            if (Math.abs(diff) > MAX_PASSOS) return 0;
            const passo = diff > 0 ? 1 : -1;
            let cur = ini, uteis = 0;
            while (cur !== fim) { cur = _somarDiasIso(cur, passo); if (this.ehDiaUtil(cur, considerarFeriados, opcoes)) uteis += passo; }
            return uteis;
        }

        /* FEAT-173: Lista os feriados computados (em dias de semana) no periodo entre dataInicio e dataFim */
        listarFeriadosEntre(dataInicio, dataFim, opcoes = {}) {
            const ini = _normalizarDataIso(dataInicio), fim = _normalizarDataIso(dataFim);
            if (!ini || !fim || ini === fim) return [];
            const diff = _diffDiasIso(ini, fim);
            if (Math.abs(diff) > MAX_PASSOS) return [];
            const passo = diff > 0 ? 1 : -1;
            const lista = [];
            let cur = ini;
            while (cur !== fim) {
                cur = _somarDiasIso(cur, passo);
                if (this.ehFimDeSemana(cur)) continue;
                const info = this.consultarFeriado(cur, opcoes);
                if (info && info.ehFeriado) {
                    const pIso = cur.split('-');
                    const dataBr = pIso.length === 3 ? `${pIso[2]}/${pIso[1]}` : cur;
                    const fers = (Array.isArray(info.feriados) && info.feriados.length > 0)
                        ? info.feriados
                        : [{ categoriaNome: info.categoriaNome || 'Feriado', descricao: info.descricao || 'Feriado' }];
                    fers.forEach((f) => {
                        lista.push({
                            dataIso: cur,
                            dataBr,
                            categoriaNome: f.categoriaNome || 'Feriado',
                            descricao: f.descricao || 'Feriado'
                        });
                    });
                }
            }
            if (passo < 0) lista.reverse();
            return lista;
        }

        async alternarCategoria(catId, habilitada) {
            const id = String(catId || '').trim();
            if (!id) return false;
            this.#estado.categoriasHabilitadas[id] = Boolean(habilitada);
            await this.#persistirStorage();
            return true;
        }

        async alternarDataDesabilitada(catId, itemId, desabilitada = true) {
            const c = String(catId || '').trim(), k = String(itemId || '').trim();
            if (!c || !k) return false;
            if (!this.#estado.datasDesabilitadas[c]) this.#estado.datasDesabilitadas[c] = {};
            if (desabilitada) this.#estado.datasDesabilitadas[c][k] = true; else delete this.#estado.datasDesabilitadas[c][k];
            await this.#persistirStorage();
            return true;
        }

        async adicionarFeriadoPessoal(item = {}) {
            const desc = String(item.descricao || '').trim();
            if (!desc) return { ok: false, motivo: 'descricao_obrigatoria' };
            const id = String(item.id || _gerarId());
            let reg = null;
            if (item.inicio && item.fim) {
                const ini = String(item.inicio).trim(), fim = String(item.fim).trim();
                if (!_validarMmDd(ini) || !_validarMmDd(fim)) return { ok: false, motivo: 'intervalo_invalido' };
                reg = { id, tipo: 'intervalo', inicio: ini, fim, descricao: desc, habilitada: item.habilitada !== false };
            } else if (item.recorrente || _validarMmDd(item.mmdd)) {
                const mmdd = _validarMmDd(item.mmdd) ? String(item.mmdd) : _normalizarDataIso(item.data).slice(5, 10);
                if (!_validarMmDd(mmdd)) return { ok: false, motivo: 'data_invalida' };
                reg = { id, recorrente: true, mmdd, descricao: desc, habilitada: item.habilitada !== false };
            } else {
                const iso = _normalizarDataIso(item.data);
                if (!iso) return { ok: false, motivo: 'data_invalida' };
                reg = { id, recorrente: false, data: iso, descricao: desc, habilitada: item.habilitada !== false };
            }
            this.#estado.pessoal.push(reg);
            await this.#persistirStorage();
            return { ok: true, item: _clonar(reg) };
        }

        async editarFeriadoPessoal(id, patchDados = {}) {
            const idx = this.#estado.pessoal.findIndex((x) => x && x.id === id);
            if (idx < 0) return { ok: false, motivo: 'nao_encontrado' };
            const cur = Object.assign({}, this.#estado.pessoal[idx], patchDados, { id });
            cur.descricao = String(cur.descricao || '').trim();
            if (!cur.descricao) return { ok: false, motivo: 'descricao_obrigatoria' };
            if (cur.tipo === 'intervalo') {
                if (!_validarMmDd(cur.inicio) || !_validarMmDd(cur.fim)) return { ok: false, motivo: 'intervalo_invalido' };
            } else if (cur.recorrente) {
                if (!_validarMmDd(cur.mmdd)) return { ok: false, motivo: 'data_invalida' };
            } else {
                const iso = _normalizarDataIso(cur.data);
                if (!iso) return { ok: false, motivo: 'data_invalida' };
                cur.data = iso;
            }
            this.#estado.pessoal[idx] = cur;
            await this.#persistirStorage();
            return { ok: true, item: _clonar(cur) };
        }

        async removerFeriadoPessoal(id) {
            const antes = this.#estado.pessoal.length;
            this.#estado.pessoal = this.#estado.pessoal.filter((x) => x && x.id !== id);
            if (this.#estado.pessoal.length === antes) return false;
            await this.#persistirStorage();
            return true;
        }

        async definirOptInIcsOnline(permitir, atualizacaoMensal = true) {
            this.#estado.optInIcsOnline = Boolean(permitir);
            this.#estado.atualizacaoMensalAutomatica = Boolean(atualizacaoMensal);
            this.#estado.atualizacaoAnualAutomatica = Boolean(atualizacaoMensal);
            await this.#persistirStorage();
            return true;
        }

        /* Define UF ativa para feriados estaduais e sincroniza automaticamente a UF e cidade do Municipal */
        async definirLocalidadeEstadual(uf) {
            const ufNorm = String(uf || 'PI').trim().toUpperCase().slice(0, 2) || 'PI';
            this.#estado.ufEstadual = ufNorm;
            this.#estado.ufMunicipal = ufNorm;
            const catMun = this.#categoriasOrdenadas().find((c) => c && c.id === 'municipal');
            const cidadesUf = [];
            if (catMun && Array.isArray(catMun.datasFixasRecorrentes)) {
                catMun.datasFixasRecorrentes.forEach((it) => {
                    if (it && String(it.uf || '').toUpperCase() === ufNorm && it.cidade && !cidadesUf.includes(it.cidade)) cidadesUf.push(it.cidade);
                });
            }
            const atual = String(this.#estado.cidadeMunicipal || '').trim();
            if (cidadesUf.length > 0 && !cidadesUf.some((c) => c.toLowerCase() === atual.toLowerCase())) {
                this.#estado.cidadeMunicipal = cidadesUf[0];
            } else if (cidadesUf.length === 0) {
                this.#estado.cidadeMunicipal = '';
            }
            await this.#persistirStorage();
            return true;
        }

        /* Define Cidade e UF ativas para feriados municipais */
        async definirLocalidadeMunicipal(cidade, uf) {
            this.#estado.cidadeMunicipal = String(cidade || 'Parnaíba').trim() || 'Parnaíba';
            this.#estado.ufMunicipal = String(uf || 'PI').trim().toUpperCase().slice(0, 2) || 'PI';
            await this.#persistirStorage();
            return true;
        }

        precisaAtualizacaoAnual(catId, anoAtual = new Date().getFullYear()) {
            const c = this.#estado.cacheIcsPorCategoria && this.#estado.cacheIcsPorCategoria[catId];
            return !c || Number(c.anoAtualizacao || 0) < Number(anoAtual);
        }

        /* Verifica se mudou o mes (YYYY-MM) para atualizar fontes .ics na primeira data do mes */
        precisaAtualizacaoMensal(catId, dataRef = new Date()) {
            const mesAtual = `${dataRef.getFullYear()}-${_pad2(dataRef.getMonth() + 1)}`;
            const c = this.#estado.cacheIcsPorCategoria && this.#estado.cacheIcsPorCategoria[catId];
            return !c || String(c.mesAtualizacao || '') !== mesAtual;
        }

        /* Define atualizacao mensal automatica individual por categoria (ex: nacional=true, forense=false) */
        async definirAtualizacaoMensalCategoria(catId, ativo) {
            const id = String(catId || '').trim();
            if (!id) return false;
            if (!this.#estado.atualizacaoMensalPorCategoria || typeof this.#estado.atualizacaoMensalPorCategoria !== 'object') {
                this.#estado.atualizacaoMensalPorCategoria = { nacional: true, forense: false };
            }
            this.#estado.atualizacaoMensalPorCategoria[id] = Boolean(ativo);
            await this.#persistirStorage();
            return true;
        }

        #atualizacaoMensalAtiva(catId) {
            const mp = this.#estado && this.#estado.atualizacaoMensalPorCategoria;
            if (mp && typeof mp[catId] === 'boolean') return mp[catId];
            return catId === 'nacional';
        }

        async verificarAtualizacaoMensalAutomatica() {
            const atualizadas = [];
            for (const cat of this.#categoriasOrdenadas()) {
                if (!cat || !this.#catAtiva(cat) || !this.#atualizacaoMensalAtiva(cat.id)) continue;
                const url = (this.#estado.fontesIcsUrl && this.#estado.fontesIcsUrl[cat.id]) || cat.fonteIcsPadrao || '';
                if (!url) continue;
                if (this.precisaAtualizacaoMensal(cat.id)) {
                    const r = await this.atualizarFonteIcsOnline(cat.id, url, { optInConfirmado: true });
                    if (r && r.ok) atualizadas.push(cat.id);
                }
            }
            return { executado: true, atualizadas };
        }

        async atualizarFonteIcsOnline(catId, urlOpcional = '', opcoes = {}) {
            const id = String(catId || '').trim();
            const cat = this.#categoriasOrdenadas().find((c) => c.id === id);
            if (!cat) return { ok: false, motivo: 'categoria_nao_encontrada' };
            if (!(Boolean(opcoes && opcoes.optInConfirmado === true) || this.#estado.optInIcsOnline)) return { ok: false, motivo: 'opt_in_ics_desativado' };
            const valU = LibCalendarioFeriados.validarUrlIcsHttps(urlOpcional || (this.#estado.fontesIcsUrl && this.#estado.fontesIcsUrl[id]) || cat.fonteIcsPadrao || '');
            if (!valU.ok) return { ok: false, motivo: valU.motivo };

            let textoIcs = '';
            try {
                const usarBridgeSw = typeof window !== 'undefined' && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function';
                if (usarBridgeSw) {
                    const rSw = await this.#enviarSw({ acao: 'HAL_CALENDARIO_FETCH_ICS', url: valU.url, optInConfirmado: true });
                    if (!rSw || !rSw.ok || typeof rSw.texto !== 'string') return { ok: false, motivo: (rSw && rSw.erro) || 'falha_http_ics' };
                    textoIcs = rSw.texto;
                } else if (typeof fetch === 'function') {
                    const r = await fetch(valU.url, { signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(12000) : undefined });
                    if (!r || !r.ok) return { ok: false, motivo: 'falha_http_ics' };
                    textoIcs = await r.text();
                }
            } catch (e) { return { ok: false, motivo: String((e && e.message) || e) }; }

            if (!textoIcs || !textoIcs.includes('BEGIN:VCALENDAR')) return { ok: false, motivo: 'ics_invalido' };
            const eventosBrutos = LibCalendarioFeriados.parsearIcsLocal(textoIcs);
            const eventos = this.#filtrarIcsContraInternos(cat, eventosBrutos);
            this.#estado.fontesIcsUrl[id] = valU.url;
            const agoraIcs = new Date();
            const mesAtualIcs = `${agoraIcs.getFullYear()}-${_pad2(agoraIcs.getMonth() + 1)}`;
            this.#estado.cacheIcsPorCategoria[id] = { url: valU.url, atualizadoEm: Date.now(), anoAtualizacao: agoraIcs.getFullYear(), mesAtualizacao: mesAtualIcs, total: eventos.length, eventos };
            await this.#persistirStorage();
            return { ok: true, categoriaId: id, totalEventos: eventos.length, atualizadoEm: this.#estado.cacheIcsPorCategoria[id].atualizadoEm };
        }

        /* Filtra eventos .ics: descarta estadual/municipal no Forense, exige recorrente ou ano atual/passado, e evita duplicar datas internas */
        #filtrarIcsContraInternos(cat, eventos) {
            if (!cat || !Array.isArray(eventos)) return [];
            const anoAtual = new Date().getFullYear();
            const mmddsInternos = new Set();
            const datasInternas = new Set();
            (cat.datasFixasRecorrentes || []).forEach((it) => { if (it && it.mmdd) mmddsInternos.add(it.mmdd); });
            (cat.datasFixas || []).forEach((it) => { if (it && it.data) datasInternas.add(it.data); });
            const vistosIcs = new Set();
            return eventos.filter((ev) => {
                if (!ev) return false;
                const descLow = String(ev.descricao || '').toLowerCase();
                if (cat.id === 'forense' && (descLow.includes('estadual') || descLow.includes('municipal'))) return false;
                const iso = ev.data || '';
                if (!ev.recorrente) {
                    const anoEv = iso.length >= 4 ? Number(iso.slice(0, 4)) : 0;
                    if (!Number.isFinite(anoEv) || (anoEv !== anoAtual && anoEv !== (anoAtual - 1))) return false;
                }
                const mmdd = ev.mmdd || (iso.length === 10 ? iso.slice(5, 10) : '');
                if (mmdd && mmddsInternos.has(mmdd)) return false;
                if (iso && datasInternas.has(iso)) return false;
                if (mmdd && (cat.intervalosRecorrentes || []).some((iv) => iv && _noIntervaloMmDd(mmdd, iv.inicio, iv.fim))) return false;
                if (iso && iso.length === 10 && Array.isArray(cat.datasMoveisPascoa) && cat.datasMoveisPascoa.length > 0) {
                    const pascoa = this.#obterPascoa(Number(iso.slice(0, 4)));
                    if (pascoa && cat.datasMoveisPascoa.some((mv) => mv && _somarDiasIso(pascoa, Number(mv.offsetDias || 0)) === iso)) return false;
                }
                const ch = ev.recorrente ? `R::${mmdd}` : `F::${iso}`;
                if (vistosIcs.has(ch)) return false;
                vistosIcs.add(ch);
                return true;
            });
        }

        /* Gerencia multiplos calendarios .ics particulares na categoria Outros / Pessoal */
        async adicionarFonteIcsPessoal(urlBruta, nomeOpcional = '') {
            const valU = LibCalendarioFeriados.validarUrlIcsHttps(urlBruta);
            if (!valU.ok) return { ok: false, motivo: valU.motivo };
            if (!Array.isArray(this.#estado.fontesIcsPessoais)) this.#estado.fontesIcsPessoais = [];
            let fonte = this.#estado.fontesIcsPessoais.find((f) => f && f.url === valU.url);
            if (!fonte) {
                fonte = { id: `icsp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, nome: String(nomeOpcional || '').trim() || valU.url.replace(/^https?:\/\//i, '').slice(0, 42), url: valU.url, atualizadoEm: 0, totalEventos: 0 };
                this.#estado.fontesIcsPessoais.push(fonte);
            }
            await this.#persistirStorage();
            const rSync = await this.atualizarFontesIcsPessoais();
            return { ok: true, fonte, totalEventos: rSync.totalEventos || 0 };
        }

        async removerFonteIcsPessoal(fonteId) {
            if (!Array.isArray(this.#estado.fontesIcsPessoais)) return false;
            this.#estado.fontesIcsPessoais = this.#estado.fontesIcsPessoais.filter((f) => f && f.id !== fonteId);
            const c = this.#estado.cacheIcsPorCategoria && this.#estado.cacheIcsPorCategoria.pessoal;
            if (c && Array.isArray(c.eventos)) {
                c.eventos = c.eventos.filter((ev) => ev && ev.fonteId !== fonteId);
                c.total = c.eventos.length;
            }
            await this.#persistirStorage();
            return true;
        }

        async atualizarFontesIcsPessoais() {
            const fontes = Array.isArray(this.#estado.fontesIcsPessoais) ? this.#estado.fontesIcsPessoais : [];
            const cat = this.#categoriasOrdenadas().find((c) => c && c.id === 'pessoal');
            const todosEventos = [];
            for (const f of fontes) {
                if (!f || !f.url) continue;
                const valU = LibCalendarioFeriados.validarUrlIcsHttps(f.url);
                if (!valU.ok) continue;
                let textoIcs = '';
                try {
                    const usarBridgeSw = typeof window !== 'undefined' && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function';
                    if (usarBridgeSw) {
                        const rSw = await this.#enviarSw({ acao: 'HAL_CALENDARIO_FETCH_ICS', url: valU.url, optInConfirmado: true });
                        if (rSw && rSw.ok && typeof rSw.texto === 'string') textoIcs = rSw.texto;
                    } else if (typeof fetch === 'function') {
                        const r = await fetch(valU.url, { signal: (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') ? AbortSignal.timeout(12000) : undefined });
                        if (r && r.ok) textoIcs = await r.text();
                    }
                } catch (_) { }
                if (!textoIcs || !textoIcs.includes('BEGIN:VCALENDAR')) continue;
                const evs = this.#filtrarIcsContraInternos(cat, LibCalendarioFeriados.parsearIcsLocal(textoIcs)).map((ev, i) => Object.assign({}, ev, { fonteId: f.id, id: ev.id || `${f.id}_${i}` }));
                f.atualizadoEm = Date.now();
                f.totalEventos = evs.length;
                todosEventos.push(...evs);
            }
            const agoraIcs = new Date();
            const mesAtualIcs = `${agoraIcs.getFullYear()}-${_pad2(agoraIcs.getMonth() + 1)}`;
            this.#estado.cacheIcsPorCategoria.pessoal = { url: 'multi', atualizadoEm: Date.now(), anoAtualizacao: agoraIcs.getFullYear(), mesAtualizacao: mesAtualIcs, total: todosEventos.length, eventos: todosEventos };
            await this.#persistirStorage();
            return { ok: true, totalEventos: todosEventos.length };
        }

        async removerDataIcsPessoal(itemId) {
            const c = this.#estado.cacheIcsPorCategoria && this.#estado.cacheIcsPorCategoria.pessoal;
            if (!c || !Array.isArray(c.eventos)) return false;
            c.eventos = c.eventos.filter((ev, idx) => (ev && (ev.id || `ics_${idx}`)) !== itemId);
            c.total = c.eventos.length;
            await this.#persistirStorage();
            return true;
        }

        async limparTudoPessoal() {
            this.#estado.pessoal = [];
            this.#estado.fontesIcsPessoais = [];
            if (this.#estado.cacheIcsPorCategoria) delete this.#estado.cacheIcsPorCategoria.pessoal;
            if (this.#estado.datasDesabilitadas) delete this.#estado.datasDesabilitadas.pessoal;
            if (this.#estado.fontesIcsUrl) delete this.#estado.fontesIcsUrl.pessoal;
            await this.#persistirStorage();
            return true;
        }

        /* Restaura a categoria para o padrao fixo: limpa cache .ics, URL customizada e datas desabilitadas */
        async resetarCategoriaParaPadrao(catId) {
            const id = String(catId || '').trim();
            if (!id) return false;
            if (this.#estado.cacheIcsPorCategoria) delete this.#estado.cacheIcsPorCategoria[id];
            if (this.#estado.datasDesabilitadas) delete this.#estado.datasDesabilitadas[id];
            if (this.#estado.fontesIcsUrl) delete this.#estado.fontesIcsUrl[id];
            await this.#persistirStorage();
            return true;
        }

        /* Retorna resumo completo das categorias ordenadas por prioridade, fontes .ics, UF/Cidade e feriados */
        obterResumoCategorias() {
            const cats = this.#categoriasOrdenadas();
            const est = this.#estado || {};
            return {
                optInIcsOnline: Boolean(est.optInIcsOnline),
                atualizacaoMensal: est.atualizacaoMensalAutomatica !== false,
                atualizacaoAnual: est.atualizacaoMensalAutomatica !== false,
                ufEstadual: String(est.ufEstadual || 'PI').toUpperCase(),
                ufMunicipal: String(est.ufMunicipal || 'PI').toUpperCase(),
                cidadeMunicipal: String(est.cidadeMunicipal || 'Parnaíba'),
                categorias: cats.map((c) => {
                    const hab = (est.categoriasHabilitadas && est.categoriasHabilitadas[c.id] !== undefined)
                        ? Boolean(est.categoriasHabilitadas[c.id])
                        : (c.habilitada !== false);
                    const desabMap = (est.datasDesabilitadas && est.datasDesabilitadas[c.id]) || {};
                    const urlIcs = (est.fontesIcsUrl && est.fontesIcsUrl[c.id]) || c.fonteIcsPadrao || '';
                    const cacheIcs = (est.cacheIcsPorCategoria && est.cacheIcsPorCategoria[c.id]) || null;
                    const datasIcs = (cacheIcs && Array.isArray(cacheIcs.eventos)) ? this.#filtrarIcsContraInternos(c, cacheIcs.eventos) : [];
                    return {
                        id: c.id,
                        nome: c.nome || c.id,
                        prioridade: c.prioridade !== undefined ? Number(c.prioridade) : 99,
                        habilitada: hab,
                        atualizacaoMensal: this.#atualizacaoMensalAtiva(c.id),
                        fonteIcs: urlIcs,
                        atualizadoEm: (cacheIcs && cacheIcs.atualizadoEm) || '',
                        datasFixasRecorrentes: _clonar(c.datasFixasRecorrentes || []),
                        datasMoveisPascoa: _clonar(c.datasMoveisPascoa || []),
                        intervalosRecorrentes: _clonar(c.intervalosRecorrentes || []),
                        datasIcs: _clonar(datasIcs),
                        feriadosPessoais: c.id === 'pessoal' ? _clonar(est.pessoal || []) : [],
                        fontesIcsPessoais: c.id === 'pessoal' ? _clonar(est.fontesIcsPessoais || []) : [],
                        datasDesabilitadas: _clonar(desabMap)
                    };
                })
            };
        }

        exportarConfiguracaoJson() { return JSON.stringify({ versao: '1.0.0', exportadoEm: new Date().toISOString(), estadoUsuario: _clonar(this.#estado) }, null, 2); }

        async importarConfiguracaoJson(entrada) {
            let obj = entrada;
            if (typeof entrada === 'string') { try { obj = JSON.parse(_limparCabJson(entrada)); } catch (_) { return { ok: false, motivo: 'json_invalido' }; } }
            const est = (obj && obj.estadoUsuario && typeof obj.estadoUsuario === 'object') ? obj.estadoUsuario : obj;
            if (!est || typeof est !== 'object') return { ok: false, motivo: 'estrutura_invalida' };
            const urlsLimpo = (est.fontesIcsUrl && typeof est.fontesIcsUrl === 'object') ? _clonar(est.fontesIcsUrl) : this.#estado.fontesIcsUrl;
            Object.keys(urlsLimpo || {}).forEach((k) => { if (urlsLimpo[k] && !LibCalendarioFeriados.validarUrlIcsHttps(urlsLimpo[k]).ok) delete urlsLimpo[k]; });
            this.#estado = Object.assign({}, this.#estado, {
                optInIcsOnline: Boolean(est.optInIcsOnline),
                atualizacaoAnualAutomatica: Boolean(est.atualizacaoAnualAutomatica),
                categoriasHabilitadas: (est.categoriasHabilitadas && typeof est.categoriasHabilitadas === 'object') ? _clonar(est.categoriasHabilitadas) : this.#estado.categoriasHabilitadas,
                datasDesabilitadas: (est.datasDesabilitadas && typeof est.datasDesabilitadas === 'object') ? _clonar(est.datasDesabilitadas) : this.#estado.datasDesabilitadas,
                fontesIcsUrl: urlsLimpo,
                pessoal: Array.isArray(est.pessoal) ? _clonar(est.pessoal).filter((p) => p && typeof p === 'object' && String(p.descricao || '').trim() && (p.data || p.mmdd || (p.inicio && p.fim))) : this.#estado.pessoal
            });
            await this.#persistirStorage();
            return { ok: true };
        }

        registrarFuncoesWit(ponteWit) {
            if (!ponteWit || typeof ponteWit.registrarFuncaoWit !== 'function') return 0;
            let n = 0;
            const reg = (nm, itf, cap, fn, ret) => { ponteWit.registrarFuncaoWit(nm, itf, cap, fn, ret); n++; };
            reg('date.isBusinessDay', 'stdlib', '', async ([d, cf, op]) => { await this.inicializar(); return this.ehDiaUtil(d, cf !== false, op || {}); }, 'bool');
            reg('date.isHoliday', 'stdlib', '', async ([d, op]) => { await this.inicializar(); return this.ehFeriado(d, op || {}); }, 'bool');
            reg('date.holidayInfo', 'stdlib', '', async ([d, op]) => { await this.inicializar(); return this.consultarFeriado(d, op || {}); }, 'record');
            reg('date.nextBusinessDay', 'stdlib', '', async ([d, nDias, cf, op]) => { await this.inicializar(); return this.proximoDiaUtil(d, nDias === undefined ? 1 : nDias, cf !== false, op || {}); }, 'string');
            reg('date.businessDaysBetween', 'stdlib', '', async ([a, b, cf, op]) => { await this.inicializar(); return this.contarDiasUteisEntre(a, b, cf !== false, op || {}); }, 'i32');
            reg('calendar.parseIcs', 'stdlib', '', ([txt, op]) => this.parsearIcsLocal(txt, op || {}), 'list');
            reg('calendar.refreshIcs', 'network', 'net', async ([catId, url, op]) => { await this.inicializar(); return await this.atualizarFonteIcsOnline(catId, url, op || {}); }, 'record');
            return n;
        }
    }

    return LibCalendarioFeriados;
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = 'lib_calendario_feriados';
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0, _seqSinal = 0;
        const _hashEvento = (txt) => { let h = 0x811c9dc5; const s = String(txt || '').slice(0, 240); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({ moduloId: MOD_ID, origem: MOD_ID, codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')), mensagem: msg, ehAbort: Boolean(ehAbort), eventoUid, eventHash, ts: Date.now() }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') { rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload); return { ok: true, eventoUid, eventHash, transporte: 'direto_memoria' }; }
                return { ok: true, eventoUid, eventHash, transporte: 'local_sem_health' };
            } catch (_) { return null; } finally { _profSinal = Math.max(0, _profSinal - 1); }
        };
        reg[MOD_ID] = Object.freeze({ moduloId: MOD_ID, origem: 'src/lib/lib-calendario-feriados.js', reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx), reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx) });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
