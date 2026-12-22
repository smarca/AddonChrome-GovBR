/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/lib-comunicador.js
- Hash: 1842455a2e53b79ac1971a7a7bd522c8
- Sign: 0aa5160f4764628836c6f97b477d7c62b84776ade204a0e7b18667c86a16bb28
- ============================================================================ */

/*
 * ARQUIVO: src/lib/lib-comunicador.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/lib/lib-comunicador.js
 * - Exportação: root.JusGovComunicador
 * - Responsabilidade: Barramento único e puro (zero UI/DOM) de transporte seguro
 *   entre módulos (memória Direto-First + IPC), validação de módulos conhecidos
 *   e origens externas, proteção anti-loop e Tríade P2.
 */

(function (root) {
    'use strict';
    if (!root || (root.JusGovComunicador && root.JusGovComunicador._v1)) return;
    let _seqCom = 0;
    let _isoSegCache = -1;
    let _isoStrCache = '';
    const _ultimas = [];
    const _handlers = new Map();
    const _dedupMap = new Map();
    const _dlq = [];
    const _canaisCache = new Map();
    const _stats = { totalMemoria: 0, totalIpc: 0, totalDedup: 0, totalFalhas: 0, totalBloqueadosSeguranca: 0, totalBloqueadosLoop: 0, clonesRapidos: 0, latenciaTotalMs: 0, latenciaAmostras: 0, porOwner: {} };

    const _concorrencia = root.JusGovConcorrenciaAssincrona || null;
    const _guardaLoop = (_concorrencia && typeof _concorrencia.GuardaAntiLoopReentrancia === 'function')
        ? new _concorrencia.GuardaAntiLoopReentrancia({ maxHops: 6, maxPorJanela: 24, janelaMs: 1000, cooldownMs: 1500 })
        : null;

    const CATALOGO_MODULOS_CONHECIDOS = Object.freeze({
        'studio': { id: 'studio', nome: 'Studio' },
        'sidepanel': { id: 'sidepanel', nome: 'Painel' },
        'monitor': { id: 'monitor', nome: 'Monitor' },
        'popup': { id: 'popup', nome: 'Popup' },
        'options': { id: 'options', nome: 'Opções' },
        'laboratorio': { id: 'laboratorio', nome: 'Laboratório' },
        'background': { id: 'background', nome: 'Núcleo' },
        'automate': { id: 'automate', nome: 'Automação' },
        'dialogos': { id: 'dialogos', nome: 'Diálogos' },
        'motor': { id: 'motor', nome: 'Motor' },
        'compilador': { id: 'compilador', nome: 'Compilador' },
        'copia': { id: 'copia', nome: 'Cópia' },
        'colar': { id: 'colar', nome: 'Colagem' },
        'navegador': { id: 'navegador', nome: 'Guias' },
        'produtividade': { id: 'produtividade', nome: 'Foco' },
        'xpath': { id: 'xpath', nome: 'Seletor' },
        'seletor': { id: 'seletor', nome: 'Seletor' },
        'estilos': { id: 'estilos', nome: 'Estilos' },
        'fullscreen': { id: 'fullscreen', nome: 'Tela Cheia' },
        'input': { id: 'input', nome: 'Atalhos' },
        'manut': { id: 'manut', nome: 'Manutenção' },
        'config': { id: 'config', nome: 'Configuração' },
        'verificadores': { id: 'verificadores', nome: 'Validador' },
        'constantes': { id: 'constantes', nome: 'Catálogo' },
        'health': { id: 'health', nome: 'Saúde' },
        'watchdog': { id: 'watchdog', nome: 'Guardião' },
        'comunicador': { id: 'comunicador', nome: 'Comunicador' },
        'interface_usuario': { id: 'interface_usuario', nome: 'Interface' },
        'concorrencia': { id: 'concorrencia', nome: 'Escalonador' },
        'observer': { id: 'observer', nome: 'Observador' },
        'kernel': { id: 'kernel', nome: 'Núcleo (Kernel)' },
        'memoria': { id: 'memoria', nome: 'Memória' },
        'storage_sync': { id: 'storage_sync', nome: 'Armazenamento' },
        'contexto_abas': { id: 'contexto_abas', nome: 'Contexto de Abas' },
        'scheduler': { id: 'scheduler', nome: 'Agendador' },
        'permissoes': { id: 'permissoes', nome: 'Permissões' },
        'diagnostico': { id: 'diagnostico', nome: 'Diagnóstico' },
        'ui_bridge': { id: 'ui_bridge', nome: 'Ponte UI' },
        'clone_resiliencia': { id: 'clone_resiliencia', nome: 'Clone Resiliência' },
        'repositorio': { id: 'repositorio', nome: 'Repositório' },
        'offscreen': { id: 'offscreen', nome: 'Auxiliar' },
        'onboarding': { id: 'onboarding', nome: 'Boas-Vindas' },
        'debug': { id: 'debug', nome: 'Testes' },
        'barra': { id: 'automate', nome: 'Automação' },
        'timetravel': { id: 'studio', nome: 'Studio' },
        'intellisense': { id: 'studio', nome: 'Studio' }
    });

    const PREFIXOS_MODULOS_CONHECIDOS = [
        ['lib_comunicador', { id: 'comunicador', nome: 'Comunicador' }],
        ['lib_interface_usuario', { id: 'interface_usuario', nome: 'Interface' }],
        ['lib_concorrencia_assincrona', { id: 'concorrencia', nome: 'Escalonador' }],
        ['lib_base_modulo', { id: 'comunicador', nome: 'Núcleo' }],
        ['lib_background', { id: 'background', nome: 'Núcleo' }],
        ['cfg_defaults', { id: 'config', nome: 'Configuração' }],
        ['automate_health', { id: 'health', nome: 'Saúde' }],
        ['automate_watchdog', { id: 'watchdog', nome: 'Guardião' }],
        ['automate_barramento', { id: 'observer', nome: 'Observador' }],
        ['automate_monitor_global', { id: 'observer', nome: 'Observador' }],
        ['kernel_memoria', { id: 'memoria', nome: 'Memória' }],
        ['kernel_storage', { id: 'storage_sync', nome: 'Armazenamento' }],
        ['kernel_contexto_abas', { id: 'contexto_abas', nome: 'Contexto de Abas' }],
        ['kernel_scheduler', { id: 'scheduler', nome: 'Agendador' }],
        ['kernel_permissoes', { id: 'permissoes', nome: 'Permissões' }],
        ['kernel_diagnostico', { id: 'diagnostico', nome: 'Diagnóstico' }],
        ['kernel_ui_bridge', { id: 'ui_bridge', nome: 'Ponte UI' }],
        ['kernel_resiliencia_clone', { id: 'clone_resiliencia', nome: 'Clone Resiliência' }],
        ['kernel_event_bus', { id: 'event_bus', nome: 'Barramento Eventos' }],
        ['kernel_runtime_manager', { id: 'runtime_manager', nome: 'Gerenciador Runtimes' }],
        ['kernel_boot', { id: 'kernel_boot', nome: 'Boot Kernel' }],
        ['kernel_supervisor', { id: 'supervisor', nome: 'Supervisor' }],
        ['kernel_painel_', { id: 'painel_kernel', nome: 'Painel Kernel' }],
        ['kernel_health', { id: 'health', nome: 'Saúde' }],
        ['kernel_watchdog', { id: 'watchdog', nome: 'Guardião' }],
        ['kernel_barramento', { id: 'observer', nome: 'Observador' }],
        ['kernel_monitor', { id: 'monitor', nome: 'Monitor' }],
        ['kernel_', { id: 'kernel', nome: 'Núcleo (Kernel)' }],
        ['mod_kernel', { id: 'kernel', nome: 'Núcleo (Kernel)' }],
        ['automate_studio', { id: 'studio', nome: 'Studio' }],
        ['automate_', { id: 'automate', nome: 'Automação' }],
        ['mod_', { id: 'automate', nome: 'Módulo' }],
        ['copia_', { id: 'copia', nome: 'Cópia' }],
        ['lib_copia_', { id: 'copia', nome: 'Cópia' }],
        ['colar_', { id: 'colar', nome: 'Colagem' }],
        ['navegador_', { id: 'navegador', nome: 'Guias' }],
        ['produt_', { id: 'produtividade', nome: 'Foco' }],
        ['lib_produt_', { id: 'produtividade', nome: 'Foco' }],
        ['input_', { id: 'input', nome: 'Atalhos' }],
        ['xpath_', { id: 'xpath', nome: 'Seletor' }],
        ['lib_seletor', { id: 'seletor', nome: 'Seletor' }],
        ['lib_config', { id: 'config', nome: 'Configuração' }],
        ['lib_verificadores', { id: 'verificadores', nome: 'Validador' }],
        ['lib_constantes', { id: 'constantes', nome: 'Catálogo' }],
        /* Registra bibliotecas de dominio (calendario de feriados e valor por extenso) para evitar bloqueio de canal no Offscreen */
        ['lib_calendario', { id: 'constantes', nome: 'Calendário' }],
        ['lib_valor_extenso', { id: 'constantes', nome: 'Extenso' }],
        ['lib_ui_', { id: 'comunicador', nome: 'Núcleo' }],
        ['options_', { id: 'options', nome: 'Opções' }],
        ['popup_', { id: 'popup', nome: 'Popup' }],
        ['editor_demo', { id: 'laboratorio', nome: 'Laboratório' }],
        ['hal_', { id: 'automate', nome: 'Automação' }],
        ['browser_hal_', { id: 'automate', nome: 'Automação' }],
        ['ponte_wit_', { id: 'automate', nome: 'Automação' }],
        ['ui_injector', { id: 'automate', nome: 'Automação' }],
        ['storage_db_', { id: 'automate', nome: 'Automação' }]
    ];

    const resolverModuloConhecido = (owner) => {
        const ch = String(owner || '').trim().toLowerCase().replace(/-/g, '_');
        if (!ch) return null;
        if (CATALOGO_MODULOS_CONHECIDOS[ch]) return CATALOGO_MODULOS_CONHECIDOS[ch];
        for (let i = 0; i < PREFIXOS_MODULOS_CONHECIDOS.length; i++) {
            if (ch.startsWith(PREFIXOS_MODULOS_CONHECIDOS[i][0])) return PREFIXOS_MODULOS_CONHECIDOS[i][1];
        }
        return null;
    };

    const formatarMicroDataHora = (ts) => {
        const d = new Date(Number(ts) || Date.now());
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
    };

    const _obterIsoRapido = (agora) => {
        const seg = Math.floor(agora / 1000);
        if (seg !== _isoSegCache) { _isoSegCache = seg; _isoStrCache = new Date(agora).toISOString(); }
        return _isoStrCache;
    };

    const SAL_SEGURANCA_COMUNICACAO = 'smarca@gmail.com';

    /* ENG-00.2 / ROOT-35 / ADR-143: Hash sincrono 256-bit (64 hex) leve para camada fina de perimetro e cross-frame
     * (dispensa SHA-256 manual bit-a-bit e hidratacao assincrona IPC pois o Chromium MV3 ja isola contextos e sender.id) */
    const _hash256Hex = (chaveStr, msgStr) => {
        const entrada = `${String(chaveStr || '')}||${String(msgStr || '')}`;
        const seeds = [0xcbf29ce484222325n, 0x84222325cbf29ce4n, 0x100000001b39e377n, 0x9e3779b97f4a7c15n];
        const prime = 0x100000001b3n;
        const mask = 0xffffffffffffffffn;
        for (let i = 0; i < entrada.length; i++) {
            const c = BigInt(entrada.charCodeAt(i));
            seeds[0] = ((seeds[0] ^ c) * prime) & mask;
            seeds[1] = ((seeds[1] ^ (c + BigInt(i + 1))) * prime) & mask;
            seeds[2] = ((seeds[2] + c + 0x9e37n) * prime) & mask;
            seeds[3] = ((seeds[3] ^ (c << 3n)) * prime) & mask;
        }
        return seeds.map((v) => v.toString(16).padStart(16, '0')).join('');
    };

    const _hashLeve = (txt) => {
        let h = 2166136261;
        const s = String(txt || '');
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
        return h.toString(36);
    };

    const _obterExtIdSeguro = () => {
        try { if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) return String(chrome.runtime.id); } catch (_) { }
        return 'local_ctx';
    };

    const _obterIdentidadeAddon = () => {
        try {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
                const man = chrome.runtime.getManifest() || {};
                return {
                    nome: String(man.name || 'JusGovBR').trim() || 'JusGovBR',
                    versao: String(man.version || '0.0.0').trim() || '0.0.0'
                };
            }
        } catch (_) { }
        return { nome: 'JusGovBR', versao: '0.0.0' };
    };

    const calcularChaveSeguranca = (versaoAddon, nomeAddon, uidRandom, sal = SAL_SEGURANCA_COMUNICACAO) => {
        const sSal = String(sal || SAL_SEGURANCA_COMUNICACAO);
        const sNome = String(nomeAddon || 'JusGovBR').trim() || 'JusGovBR';
        const sVer = String(versaoAddon || '0.0.0').trim() || '0.0.0';
        const sUid = String(uidRandom || '').trim();
        return _hash256Hex(sSal, `${sNome}|${sVer}|${sSal}|${sUid}`);
    };

    const _identAddon = _obterIdentidadeAddon();
    const _extIdNativo = _obterExtIdSeguro();
    /* ADR-250: Chave determinística idêntica em 100% dos contextos MV3 (SW, Offscreen onde getManifest() não existe, Studio, Popup, SidePanel e Abas) */
    const _chavePerimetroNativo = calcularChaveSeguranca('mv3_perimetro', 'JusGovBR', _extIdNativo, SAL_SEGURANCA_COMUNICACAO);
    const _chavePerimetroManifesto = calcularChaveSeguranca(_identAddon.versao, _identAddon.nome, _extIdNativo, SAL_SEGURANCA_COMUNICACAO);
    let _uidStartupSessao = _extIdNativo;
    let _chaveSegurancaSessao = _chavePerimetroNativo;
    let _secKeyFp = _chaveSegurancaSessao.slice(0, 12);
    let _chaveIniciadaEm = Date.now();
    const _subchavesCache = new Map();

    const _aplicarRegistroChaveSessao = (reg) => {
        if (!reg || typeof reg !== 'object' || !reg.uidStartup) return false;
        const uidNorm = String(reg.uidStartup).trim();
        if (!uidNorm) return false;
        const verNorm = String(reg.versaoAddon || _identAddon.versao).trim() || _identAddon.versao;
        const nomeNorm = String(reg.nomeAddon || _identAddon.nome).trim() || _identAddon.nome;
        _uidStartupSessao = uidNorm;
        _chaveSegurancaSessao = calcularChaveSeguranca(verNorm, nomeNorm, uidNorm, SAL_SEGURANCA_COMUNICACAO);
        _secKeyFp = _chaveSegurancaSessao.slice(0, 12);
        _chaveIniciadaEm = Number(reg.iniciadoEm || Date.now());
        _subchavesCache.clear();
        return true;
    };

    const obterChaveSeguranca = () => _chaveSegurancaSessao;

    const derivarSubchaveModulo = (moduloId) => {
        const modNorm = String(moduloId || 'geral').trim().toLowerCase();
        const chCache = `${_secKeyFp}|${modNorm}`;
        if (_subchavesCache.has(chCache)) return _subchavesCache.get(chCache);
        const sub = _hash256Hex(_chaveSegurancaSessao, `mod|${modNorm}`);
        if (_subchavesCache.size > 64) _subchavesCache.clear();
        _subchavesCache.set(chCache, sub);
        return sub;
    };

    const assinarDados = (payloadStr, escopo = 'geral') => {
        return _hash256Hex(_chaveSegurancaSessao, `${String(escopo || 'geral')}|${String(payloadStr || '')}`);
    };

    const verificarAssinatura = (payloadStr, assinatura, escopo = 'geral') => {
        const sig = String(assinatura || '').trim().toLowerCase();
        if (!/^[0-9a-f]{64}$/.test(sig)) return false;
        return sig === assinarDados(payloadStr, escopo);
    };

    const _assinarEnvelope = (extId, ownerId, acao, uid, ts) => {
        return assinarDados(`${extId}|${ownerId}|${acao}|${uid}|${ts}`, 'envelope');
    };

    const inicializarChaveSegurancaSessao = async () => obterMetadadosSeguranca();

    const obterRegistroChaveSessaoInterno = () => ({
        uidStartup: _uidStartupSessao,
        chaveHash: _chaveSegurancaSessao,
        versaoAddon: _identAddon.versao,
        nomeAddon: _identAddon.nome,
        iniciadoEm: _chaveIniciadaEm
    });

    const obterMetadadosSeguranca = () => ({
        algoritmo: 'CHROME-ISOLATION+FNV256',
        versaoAddon: _identAddon.versao,
        nomeAddon: _identAddon.nome,
        salAplicado: true,
        hidratada: true,
        secMode: 'nativo_isolado',
        secKeyFp: _secKeyFp,
        iniciadoEm: _chaveIniciadaEm
    });

    const _clonarSeguro = (obj) => {
        if (obj === null || typeof obj !== 'object') return obj;
        if (!Array.isArray(obj)) {
            const rasa = {}; let temAninhado = false; const chaves = Object.keys(obj);
            for (let i = 0; i < chaves.length; i++) {
                const k = chaves[i], v = obj[k];
                if (v !== null && typeof v === 'object') { temAninhado = true; break; }
                rasa[k] = v;
            }
            if (!temAninhado) { _stats.clonesRapidos++; return rasa; }
        }
        try { return structuredClone(obj); } catch (_) { }
        try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return obj; }
    };

    const _triadeCom = {
        self: 'comunicador', prioridade: 2, modo: 'ativo+passivo+ocioso_cpu_opt',
        ultimoPulsoOciosoTs: 0, ultimaAtividadeTs: 0, totalPulsosOciosos: 0, pulsosPoupados: 0, backoffMs: 15000,
        pares: { health: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' }, watchdog: { ok: true, ultimoPassivoTs: 0, ultimoAtivoTs: 0, ultimoTipo: '' } }
    };

    /* ADR-247 / ADR-248: Buffer separado para tráfego do próprio painel, metadados amigáveis de abas, ponte multi-destino e estabilização de DLQ */
    const _ultimasMonitorInterno = [];
    const _cacheMetaAbas = new Map();
    const _falhasRecentesTs = [];
    const TTL_ERRO_MS = 300000; /* 5 minutos */
    const JANELA_GRACA_STARTUP_MS = 60000; /* 1º minuto após restart do addon */
    let _addonStartupTs = Date.now();
    let _ultimoErroTs = 0;
    let _ultimoSucessoTs = 0;
    const _ouvintesTrafego = new Set();

    const _erroExpiradoOuStartup = (tsErro, agora = Date.now()) => {
        const t = Number(tsErro || 0);
        if (!t) return true;
        if ((agora - t) > TTL_ERRO_MS) return true;
        if (t >= _addonStartupTs && (t - _addonStartupTs) <= JANELA_GRACA_STARTUP_MS && (agora - _addonStartupTs) > JANELA_GRACA_STARTUP_MS) return true;
        return false;
    };

    const _purgarDlqExpirada = (agora = Date.now()) => {
        let removidos = 0;
        for (let i = _dlq.length - 1; i >= 0; i--) {
            if (!_dlq[i] || _erroExpiradoOuStartup(_dlq[i].ts, agora)) { _dlq.splice(i, 1); removidos++; }
        }
        while (_falhasRecentesTs.length > 0 && ((agora - _falhasRecentesTs[0]) > 15000 || _erroExpiradoOuStartup(_falhasRecentesTs[0], agora))) {
            _falhasRecentesTs.shift();
        }
        if (_dlq.length === 0) _ultimoErroTs = 0;
        else _ultimoErroTs = Math.max(..._dlq.map((d) => Number(d.ts || 0)));
        return removidos;
    };

    const _ehErroBenignoSemReceptor = (msgErr) => {
        const s = String(msgErr || '').toLowerCase();
        return s.includes('receiving end does not exist') || s.includes('message port closed before a response was received') || s.includes('no tab with id');
    };

    const _notificarOuvintesTrafego = (reg) => {
        if (!reg || _ouvintesTrafego.size === 0) return;
        _ouvintesTrafego.forEach((fn) => { try { fn(reg); } catch (_) { } });
    };

    const registrarMetaAba = (tabIdRaw, meta = {}) => {
        const tid = Number(tabIdRaw || 0);
        if (!tid) return false;
        const ctxAbas = root && root.JusGovInstanciaKernelContextoAbas;
        if (ctxAbas && typeof ctxAbas.registrarAba === 'function') {
            ctxAbas.registrarAba(tid, meta);
            return true;
        }
        const ant = _cacheMetaAbas.get(tid) || {};
        const url = String((meta && meta.url) || ant.url || '').trim();
        const titulo = String((meta && (meta.titulo || meta.title)) || ant.titulo || '').trim();
        const fechada = Boolean(meta && meta.fechada === true);
        _cacheMetaAbas.set(tid, { tabId: tid, titulo, url, fechada, ts: Date.now() });
        if (_cacheMetaAbas.size > 160) {
            const k0 = _cacheMetaAbas.keys().next().value;
            if (k0 !== undefined) _cacheMetaAbas.delete(k0);
        }
        return true;
    };

    const descreverAbaAmigavel = (tabOuId) => {
        if (!tabOuId) return '';
        const ctxAbas = root && root.JusGovInstanciaKernelContextoAbas;
        if (ctxAbas && typeof ctxAbas.descreverAbaAmigavel === 'function') {
            return ctxAbas.descreverAbaAmigavel(tabOuId);
        }
        let tid = 0, url = '', titulo = '', fechada = false;
        if (typeof tabOuId === 'number' || typeof tabOuId === 'string') {
            tid = Number(tabOuId || 0);
            const c = _cacheMetaAbas.get(tid);
            if (c) { url = c.url || ''; titulo = c.titulo || ''; fechada = Boolean(c.fechada); }
        } else if (typeof tabOuId === 'object') {
            tid = Number(tabOuId.id || tabOuId.tabId || 0);
            url = String(tabOuId.url || '').trim();
            titulo = String(tabOuId.title || tabOuId.titulo || '').trim();
            fechada = Boolean(tabOuId.fechada);
            if (tid && (url || titulo)) registrarMetaAba(tid, { url, titulo, fechada });
            else if (tid && _cacheMetaAbas.has(tid)) {
                const c = _cacheMetaAbas.get(tid);
                url = url || c.url || ''; titulo = titulo || c.titulo || ''; fechada = fechada || Boolean(c.fechada);
            }
        }
        const uLow = url.toLowerCase();
        if (uLow.includes('automate-studio.html')) return 'Studio';
        if (uLow.includes('sidepanel.html')) return 'Painel Lateral';
        if (uLow.includes('options.html')) return 'Opções';
        if (uLow.includes('popup.html')) return 'Popup';
        if (uLow.includes('offscreen.html')) return 'Auxiliar (Offscreen)';
        let host = '';
        if (url) {
            try {
                const uObj = new URL(url);
                host = uObj.protocol === 'chrome:' ? (`chrome://${uObj.hostname}`) : (uObj.hostname || uObj.protocol.replace(/:$/, ''));
            } catch (_) {
                host = url.slice(0, 32);
            }
        }
        const titCurto = titulo ? (titulo.length > 28 ? (titulo.slice(0, 27) + '…') : titulo) : '';
        const sufFech = fechada ? ' [fechada]' : '';
        if (titCurto && host) return `Aba "${titCurto}" (${host})${sufFech}`;
        if (host) return `Aba (${host})${sufFech}`;
        if (titCurto) return `Aba "${titCurto}"${sufFech}`;
        return fechada ? 'Aba fechada' : 'Aba do navegador';
    };

    const _normalizarPrioridadeTrafego = (prioRaw, tipoNorm = 'info') => {
        const s = String(prioRaw ?? '').trim().toLowerCase();
        if (s === '0' || s === 'p0' || s === 'critica' || s === 'crítica' || s === 'critical' || s === 'emerg' || s === 'alert') return 'critica';
        if (s === '1' || s === 'p1' || s === 'alta' || s === 'high' || s === 'urgente') return 'alta';
        if (s === '3' || s === 'p3' || s === 'baixa' || s === 'low' || s === 'ocioso') return 'baixa';
        if (s === '2' || s === 'p2' || s === 'normal' || s === 'media' || s === 'média') return 'normal';
        if (tipoNorm === 'erro' || tipoNorm === 'aviso') return 'alta';
        if (tipoNorm === 'debug') return 'baixa';
        return 'normal';
    };

    const _inferirTipoTrafego = (msg, acaoStr = '', tipoExplicito = '') => {
        const expl = String(tipoExplicito || (msg && (msg.tipoTrafego || msg.severidade || msg.nivel)) || '').trim().toLowerCase();
        if (/^(?:erro|error|err|crit|emerg|alert|falha|seguranca|bloqueio)$/.test(expl)) return 'erro';
        if (/^(?:aviso|warn|warning|alerta|pre_fechamento)$/.test(expl)) return 'aviso';
        if (/^(?:debug|trace|depuracao|step|replay)$/.test(expl)) return 'debug';
        if (/^(?:triade|tríade|pulso|heartbeat|saude|watchdog)$/.test(expl)) return 'triade';
        if (expl === 'info' || expl === 'notice') return 'info';
        const aU = String(acaoStr || '').toUpperCase();
        if (msg && (msg.erro || msg.ehBugProprio === true || msg.ehAbort === true || msg._bloqueadoSeguranca || msg._bloqueadoLoop)) return 'erro';
        if (/(?:ERRO|FALHA|ABORT|BLOQUEAD|REJEITAD|DLQ|EXCEPTION)/.test(aU)) return 'erro';
        if (/(?:AVISO|WARN|ALERTA|PRE_FECHAMENTO|FECHAMENTO_INDEVIDO|RECUPERAC|RETRY|FALLBACK)/.test(aU)) return 'aviso';
        if (/(?:DEBUG|TRACE|REPLAY|STEP|BREAKPOINT|HOT_SWAP|INSPECIONAR|SONDAR)/.test(aU)) return 'debug';
        if (/(?:TRIADE|HEARTBEAT|WATCHDOG|HEALTH_STATUS|PULSO|TUDO_CERTO)/.test(aU)) return 'triade';
        return 'info';
    };

    const _resolverListaDestinos = (listaBruta) => {
        const nomes = [];
        const ids = [];
        const add = (raw) => {
            const s = String(raw || '').trim();
            if (!s) return;
            if (s === '*' || s.toLowerCase() === 'todos' || s.toLowerCase() === 'broadcast') {
                if (!ids.includes('todos')) { ids.push('todos'); nomes.push('Todos os Módulos'); }
                return;
            }
            const dMod = resolverModuloConhecido(s);
            const id = dMod ? dMod.id : s.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
            const nm = dMod ? dMod.nome : s;
            if (id && !ids.includes(id)) { ids.push(id); nomes.push(nm); }
        };
        if (Array.isArray(listaBruta)) listaBruta.forEach(add);
        else if (typeof listaBruta === 'string') listaBruta.split(/[,|+]+/).forEach(add);
        return { destino: nomes.join(', '), destinoId: ids[0] || '', destinosIds: ids };
    };

    /* ADR-248: Comunicador é PONTE (meio intermediário), nunca destino final de outros módulos; suporta 1 ou + destinos simultâneos */
    const _inferirDestinoTrafego = (m, ac) => {
        if (m && (Array.isArray(m.destinos) && m.destinos.length > 0)) {
            const resM = _resolverListaDestinos(m.destinos);
            if (resM.destino) return resM;
        }
        const destCampo = m && (m.destinoFinal || m.destino);
        if (destCampo) {
            const dStr = String(destCampo).trim();
            if (dStr && dStr.toLowerCase() !== 'comunicador' && dStr.toLowerCase() !== 'comunicacao') {
                const resD = _resolverListaDestinos(dStr);
                if (resD.destino) return resD;
            }
        }
        if (m && m._tabDestinoId) {
            const descAba = descreverAbaAmigavel(m._tabDestinoMeta || m._tabDestinoId);
            return { destino: descAba, destinoId: 'aba', destinosIds: ['aba'] };
        }
        const aU = String(ac || '').toUpperCase();
        if (aU.includes('HEALTH')) return { destino: 'Saúde (Health)', destinoId: 'health', destinosIds: ['health'] };
        if (aU.includes('WATCHDOG')) return { destino: 'Guardião (Watchdog)', destinoId: 'watchdog', destinosIds: ['watchdog'] };
        if (aU.includes('OBSERVER')) return { destino: 'Observador', destinoId: 'observer', destinosIds: ['observer'] };
        if (aU.includes('TRIADE')) return { destino: 'Saúde (Health), Guardião (Watchdog)', destinoId: 'health', destinosIds: ['health', 'watchdog'] };
        if (aU.includes('MONITOR') || aU.includes('SESSAO') || aU.includes('SIDEPANEL')) return { destino: 'Monitor Global', destinoId: 'monitor', destinosIds: ['monitor'] };
        if (aU.includes('CAPTURA') || aU.includes('SELETOR') || aU.includes('XPATH')) return { destino: 'Seletor', destinoId: 'seletor', destinosIds: ['seletor'] };
        if (aU.startsWith('HAL_DIALOG')) return { destino: 'Diálogos', destinoId: 'dialogos', destinosIds: ['dialogos'] };
        if (aU.startsWith('HAL_') || aU.includes('AUTOMATE_')) return { destino: 'Automação', destinoId: 'automate', destinosIds: ['automate'] };
        if (aU.startsWith('OFFSCREEN_')) return { destino: 'Auxiliar (Offscreen)', destinoId: 'offscreen', destinosIds: ['offscreen'] };
        if (aU.includes('SEM_') || aU.includes('GLOBAL')) return { destino: 'Estado / Semáforo', destinoId: 'automate', destinosIds: ['automate'] };
        if (aU.includes('POMODORO') || aU.includes('TRABALHO') || aU.includes('PRODUT')) return { destino: 'Foco', destinoId: 'produtividade', destinosIds: ['produtividade'] };
        if (aU.includes('COPIA')) return { destino: 'Cópia', destinoId: 'copia', destinosIds: ['copia'] };
        if (aU.includes('NAVEGADOR') || aU.includes('GUIA') || aU.includes('ABA')) return { destino: 'Guias', destinoId: 'navegador', destinosIds: ['navegador'] };
        if (aU.includes('KERNEL_MEMORIA') || aU.includes('MEMORIA')) return { destino: 'Memória', destinoId: 'memoria', destinosIds: ['memoria'] };
        if (aU.startsWith('KERNEL_')) return { destino: 'Núcleo (Kernel)', destinoId: 'kernel', destinosIds: ['kernel'] };
        if (aU.includes('CONFIG') || aU.includes('PERFIL')) return { destino: 'Configuração', destinoId: 'config', destinosIds: ['config'] };
        return { destino: 'Núcleo (SW)', destinoId: 'background', destinosIds: ['background'] };
    };

    /* Identifica automaticamente onde a chamada esta ocorrendo (painel, guia, iframe ou SW) */
    const _detectarOndeAtual = () => {
        try {
            const loc = (typeof location !== 'undefined' && location) ? location : null;
            if (!loc || !loc.href) return { onde: 'Núcleo (SW)', ehPainelUi: false };
            const u = String(loc.href).toLowerCase();
            if (u.includes('options.html')) return { onde: 'Opções', ehPainelUi: true };
            if (u.includes('sidepanel.html')) return { onde: 'Painel Lateral', ehPainelUi: true };
            if (u.includes('popup.html')) return { onde: 'Popup', ehPainelUi: true };
            if (u.includes('automate-studio.html')) return { onde: 'Studio', ehPainelUi: true };
            if (u.includes('offscreen.html')) return { onde: 'Auxiliar (Offscreen)', ehPainelUi: false };
            if (/^https?:\/\//i.test(u)) {
                const host = String(loc.hostname || '').replace(/^www\./i, '') || 'guia';
                const emFrame = (typeof window !== 'undefined' && window !== window.top);
                return { onde: `Guia: ${host}${emFrame ? ' (iframe)' : ''}`, ehPainelUi: false };
            }
            return { onde: 'Extensão', ehPainelUi: false };
        } catch (_) {
            return { onde: 'Núcleo (SW)', ehPainelUi: false };
        }
    };

    const _detectarOndePorSender = (sender, fallbackLocal = null) => {
        if (sender && (sender.url || (sender.tab && sender.tab.url))) {
            const u = String(sender.url || (sender.tab && sender.tab.url) || '').toLowerCase();
            if (u.includes('options.html')) return { onde: 'Opções', ehPainelUi: true };
            if (u.includes('sidepanel.html')) return { onde: 'Painel Lateral', ehPainelUi: true };
            if (u.includes('popup.html')) return { onde: 'Popup', ehPainelUi: true };
            if (u.includes('automate-studio.html')) return { onde: 'Studio', ehPainelUi: true };
            if (u.includes('offscreen.html')) return { onde: 'Auxiliar (Offscreen)', ehPainelUi: false };
            if (/^https?:\/\//i.test(u)) {
                try {
                    const host = new URL(u).hostname.replace(/^www\./i, '') || 'guia';
                    const emFrame = Number(sender.frameId || 0) > 0;
                    return { onde: `Guia: ${host}${emFrame ? ' (iframe)' : ''}`, ehPainelUi: false };
                } catch (_) { return { onde: 'Guia web', ehPainelUi: false }; }
            }
        }
        return fallbackLocal || _detectarOndeAtual();
    };

    const _ehAcaoInternaPainel = (acaoRaw, ehPainelUi) => {
        const aU = String(acaoRaw || '').toUpperCase();
        if (!aU) return false;
        if (
            aU === 'AUTOMATE_COMUNICACAO_OBTER_TRAFEGO' ||
            aU === 'AUTOMATE_COMUNICACAO_LIMPAR_DLQ' ||
            aU === 'AUTOMATE_LISTAR_ESTADO_MONITOR' ||
            aU === 'CONTAINERS_OBTER_STATUS_GLOBAL' ||
            aU === 'NUCLEO_WORKER_OBTER_STATUS' ||
            aU === 'AUTOMATE_MONITOR_OBTER_SNAPSHOT_ABA' ||
            aU === 'POPUP_FLUTUANTE_ABRIR_OU_FOCAR' ||
            aU.startsWith('MINISTATUS_') ||
            aU.startsWith('KERNEL_OBTER_') ||
            aU.startsWith('AUTOMATE_HEALTH_OBTER_') ||
            aU.startsWith('AUTOMATE_WATCHDOG_OBTER_') ||
            aU.startsWith('AUTOMATE_COMUNICACAO_OBTER_')
        ) return true;
        if (ehPainelUi && (
            aU === 'OBTERSTATUSTRABALHO' ||
            aU === 'PINGATIVIDADETRABALHO' ||
            aU === 'OBTER_STATUS_TRABALHO' ||
            aU === 'PING_ATIVIDADE_TRABALHO'
        )) return true;
        return false;
    };

    /* Infere motivo legivel em PT-BR (sem expor nomes internos) ou usa detalhe/motivo explicito */
    const _inferirMotivoTrafego = (m, ac) => {
        if (m && typeof m === 'object') {
            const expl = m._motivo || m.motivo || m.detalhe || m.descricao;
            if (expl && String(expl).trim()) return String(expl).trim().slice(0, 140);
        }
        const aU = String(ac || '').toUpperCase();
        const extraCtx = (m && (m.objetoId || m.contextoId || m.operacao))
            ? ` (${[m.operacao, m.objetoId ? ('@_' + String(m.objetoId).replace(/^@_?/, '')) : '', m.contextoId].filter(Boolean).join(' · ')})`
            : '';
        if (aU.includes('TRIADE_PULSO_TUDO_CERTO')) return 'Verificação periódica de saúde da tríade';
        if (aU.includes('TRIADE_PULSO_OCIOSO')) return 'Tríade em espera (sem pares ativos)';
        if (aU.includes('AUTOMATE_LISTAR_ESTADO_MONITOR')) return 'Atualização do estado do monitor no painel';
        if (aU.includes('OBTERSTATUSTRABALHO') || aU.includes('OBTER_STATUS_TRABALHO')) return 'Leitura de status de foco/trabalho no painel';
        if (aU.includes('PINGATIVIDADETRABALHO') || aU.includes('PING_ATIVIDADE_TRABALHO')) return 'Registro de atividade de trabalho/foco';
        if (aU.includes('AUTOMATE_COMUNICACAO_OBTER_TRAFEGO')) return 'Consulta de tráfego recente pelo painel';
        if (aU.includes('AUTOMATE_INSPECIONAR_OBJETO_AO_VIVO')) return 'Inspeção de objeto ao vivo na guia' + extraCtx;
        if (aU.includes('AUTOMATE_DESTACAR_ELEMENTO_AO_VIVO')) return 'Destaque visual do elemento na guia' + extraCtx;
        if (aU.includes('AUTOMATE_TESTAR_CONTEXTO_VIVO')) return 'Teste ao vivo do contexto nas guias' + extraCtx;
        if (aU.includes('JUSGOV_TROCAR_GUIA_SELETOR')) return 'Troca de guia e injeção para captura de seletor';
        if (aU.includes('JUSGOV_INICIAR_CAPTURA_OBJETO')) return 'Ativação do modo captura na guia' + extraCtx;
        if (aU.startsWith('HAL_EXEC_FRAME')) return 'Execução de operação em frame da guia' + extraCtx;
        if (aU.includes('KERNEL_OBTER_')) return 'Telemetria do núcleo para exibição no painel';
        if (aU.includes('MINISTATUS_')) return 'Sincronização da barra de status';
        if (extraCtx) return 'Operação de módulo' + extraCtx;
        return '-';
    };

    const _registrarTrafego = (item) => {
        if (!item || typeof item !== 'object') return null;
        const agora = Number(item.ts || Date.now());
        const uid = String(item.eventoUid || `trf_${agora.toString(36)}_${++_seqCom}`);
        const ehMonInt = Boolean(item.monitorInterno === true);
        const bufAlvo = ehMonInt ? _ultimasMonitorInterno : _ultimas;
        if (bufAlvo.length > 0) {
            for (let i = bufAlvo.length - 1; i >= Math.max(0, bufAlvo.length - 12); i--) {
                if (bufAlvo[i] && bufAlvo[i].eventoUid === uid) return bufAlvo[i];
            }
        }
        const tipoNorm = _inferirTipoTrafego(item, item.acao, item.tipo);
        const prioNorm = _normalizarPrioridadeTrafego(item.prioridade, tipoNorm);
        const destIds = Array.isArray(item.destinosIds) && item.destinosIds.length > 0
            ? item.destinosIds.map((x) => String(x || '').toLowerCase()).filter(Boolean)
            : [String(item.destinoId || 'background').toLowerCase()];
        const canalBruto = String(item.canal || 'IPC Runtime');
        const canalVia = /^(?:Comunicador|Observer)\b/i.test(canalBruto) ? canalBruto : `Comunicador · ${canalBruto}`;
        const reg = {
            owner: String(item.owner || 'background'),
            moduloNome: String(item.moduloNome || (resolverModuloConhecido(item.owner) || {}).nome || item.owner || 'Núcleo'),
            destino: String(item.destino || 'Núcleo (SW)'),
            destinoId: destIds[0] || 'background',
            destinosIds: destIds,
            canal: canalVia,
            acao: String(item.acao || 'evento').slice(0, 140),
            prioridade: prioNorm,
            tipo: tipoNorm,
            eventoUid: uid,
            ts: agora,
            dataMicro: String(item.dataMicro || formatarMicroDataHora(agora)),
            onde: String(item.onde || '').slice(0, 60),
            motivo: String(item.motivo || '').slice(0, 140),
            origemPainelUi: Boolean(item.origemPainelUi === true),
            monitorInterno: ehMonInt,
            modoPainel: ehMonInt ? String(item.modoPainel || 'ativo') : ''
        };
        bufAlvo.push(reg);
        const limBuf = ehMonInt ? 100 : 200;
        if (bufAlvo.length > limBuf) bufAlvo.shift();
        _notificarOuvintesTrafego(reg);
        return reg;
    };

    const registrarTrafegoPonte = (opcoes = {}) => {
        if (!opcoes || typeof opcoes !== 'object') return null;
        const origRaw = String(opcoes.owner || opcoes.origem || 'background').trim();
        const modO = resolverModuloConhecido(origRaw) || { id: origRaw.toLowerCase() || 'background', nome: origRaw || 'Núcleo' };
        const destInfo = _inferirDestinoTrafego(opcoes, opcoes.acao || '');
        return _registrarTrafego({
            owner: modO.id,
            moduloNome: modO.nome,
            destino: destInfo.destino,
            destinoId: destInfo.destinoId,
            destinosIds: destInfo.destinosIds,
            canal: String(opcoes.canal || 'Comunicador · Memória'),
            acao: String(opcoes.acao || 'evento'),
            prioridade: opcoes.prioridade,
            tipo: opcoes.tipo || '',
            eventoUid: opcoes.eventoUid || '',
            ts: Number(opcoes.ts || Date.now()),
            dataMicro: opcoes.dataMicro || '',
            onde: String(opcoes.onde || _detectarOndeAtual().onde),
            motivo: _inferirMotivoTrafego(opcoes, opcoes.acao || ''),
            origemPainelUi: Boolean(opcoes.origemPainelUi || _detectarOndeAtual().ehPainelUi),
            monitorInterno: Boolean(opcoes.monitorInterno === true || _ehAcaoInternaPainel(opcoes.acao || '', Boolean(opcoes.origemPainelUi || _detectarOndeAtual().ehPainelUi))),
            modoPainel: opcoes.modoPainel || ''
        });
    };

    const registrarTrafegoRecebido = (msg, sender = null) => {
        if (!msg || typeof msg !== 'object') return null;
        if (sender && sender.tab && sender.tab.id) registrarMetaAba(sender.tab.id, { url: sender.tab.url, titulo: sender.tab.title });
        const acaoBase = String(msg.acao || msg.tipo || 'msg');
        const acaoExib = (acaoBase === 'AUTOMATE_COMUNICACAO_ENVIAR' && msg.subacao) ? `${acaoBase}:${msg.subacao}` : acaoBase;
        let owId = String(msg.owner || msg.origem || '').trim();
        if (!owId && sender) {
            const u = String(sender.url || '').toLowerCase();
            if (u.includes('automate-studio.html')) owId = 'studio';
            else if (u.includes('sidepanel.html')) owId = 'sidepanel';
            else if (u.includes('popup.html')) owId = 'popup';
            else if (u.includes('options.html')) owId = 'options';
            else if (u.includes('offscreen.html')) owId = 'offscreen';
            else if (sender.tab && sender.tab.id) owId = 'automate';
            else owId = 'background';
        }
        const mod = resolverModuloConhecido(owId) || { id: owId || 'externo', nome: owId || 'Externo' };
        if (acaoBase === 'KERNEL_PONTE_ENCAMINHAR') return null;
        const infoOndeRec = _detectarOndePorSender(sender, msg._origemOnde ? { onde: String(msg._origemOnde), ehPainelUi: Boolean(msg._origemPainelUi) } : null);
        const ehPainelOrig = Boolean(msg._origemPainelUi === true || infoOndeRec.ehPainelUi);
        const ehMonInt = Boolean(msg._monitorInterno === true || _ehAcaoInternaPainel(acaoBase, ehPainelOrig));
        const destInfo = _inferirDestinoTrafego(msg, acaoExib);
        const descAbaOrig = (sender && sender.tab && sender.tab.id) ? descreverAbaAmigavel(sender.tab) : '';
        const rotOrig = descAbaOrig && descAbaOrig !== mod.nome ? `${mod.nome} · ${descAbaOrig}` : mod.nome;
        if (!ehMonInt) {
            _triadeCom.ultimaAtividadeTs = Date.now();
            _ultimoSucessoTs = _triadeCom.ultimaAtividadeTs;
        }
        return _registrarTrafego({
            owner: mod.id,
            moduloNome: rotOrig,
            destino: destInfo.destino,
            destinoId: destInfo.destinoId,
            destinosIds: destInfo.destinosIds,
            canal: String(msg._canalReg || (sender && sender.tab ? 'Comunicador · IPC Aba' : 'Comunicador · IPC')),
            acao: acaoExib,
            prioridade: msg.prioridade,
            tipo: msg.tipoTrafego || msg.severidade || '',
            eventoUid: msg.eventoUid || '',
            ts: Number(msg.dataMensagemTs || Date.now()),
            dataMicro: msg.dataMicro || '',
            onde: String(msg._origemOnde || infoOndeRec.onde),
            motivo: _inferirMotivoTrafego(msg, acaoExib),
            origemPainelUi: ehPainelOrig,
            monitorInterno: ehMonInt,
            modoPainel: ehMonInt ? String(msg._modoPainel || 'ativo') : ''
        });
    };

    const obterTrafegoRecente = (filtros = {}) => {
        const f = (filtros && typeof filtros === 'object') ? filtros : {};
        const modoPainel = String(f.filtroPainel || (f.incluirMonitorInterno === true ? 'incluir' : 'ocultar')).trim().toLowerCase();
        const fOrig = String(f.origem || '').trim().toLowerCase();
        const fDest = String(f.destino || '').trim().toLowerCase();
        const fPrio = String(f.prioridade || '').trim().toLowerCase();
        const fTipo = String(f.tipo || '').trim().toLowerCase();
        const lim = Math.max(1, Math.min(200, Number(f.limite || 80)));

        let base = [];
        if (modoPainel === 'somente') base = _ultimasMonitorInterno.slice();
        else if (modoPainel === 'incluir') base = _ultimas.concat(_ultimasMonitorInterno);
        else base = _ultimas.slice();
        base.sort((a, b) => Number((b && b.ts) || 0) - Number((a && a.ts) || 0));

        const filtrados = [];
        for (let i = 0; i < base.length; i++) {
            const it = base[i];
            if (!it) continue;
            if (fOrig && String(it.owner || '').toLowerCase() !== fOrig) continue;
            if (fDest) {
                const dIds = Array.isArray(it.destinosIds) ? it.destinosIds : [String(it.destinoId || '').toLowerCase()];
                const dNm = String(it.destino || '').toLowerCase();
                if (!dIds.includes(fDest) && !dNm.includes(fDest)) continue;
            }
            if (fPrio && String(it.prioridade || 'normal').toLowerCase() !== fPrio) continue;
            if (fTipo && String(it.tipo || 'info').toLowerCase() !== fTipo) continue;
            filtrados.push(it);
            if (filtrados.length >= lim) break;
        }
        return filtrados;
    };

    const _registrarDlq = (owner, acao, eventoUid, erro, meta = {}) => {
        const agora = Date.now();
        const msgErrBruto = String((erro && erro.message) || erro || 'falha_comunicacao');
        if (meta && meta.silenciarSemReceptor && _ehErroBenignoSemReceptor(msgErrBruto)) return;
        _purgarDlqExpirada(agora);
        _stats.totalFalhas++; _triadeCom.backoffMs = 15000;
        _ultimoErroTs = agora;
        _falhasRecentesTs.push(agora);
        while (_falhasRecentesTs.length > 0 && (agora - _falhasRecentesTs[0]) > 15000) _falhasRecentesTs.shift();
        const msgErr = String((erro && erro.message) || erro || 'falha_comunicacao');
        const modOrig = resolverModuloConhecido(owner) || { id: String(owner || 'desconhecido'), nome: String(owner || 'Desconhecido') };
        const destInfo = (meta && (meta.destino || meta.destinos || meta._tabDestinoId))
            ? _inferirDestinoTrafego(meta, acao)
            : _inferirDestinoTrafego({}, acao);
        const dataMicro = formatarMicroDataHora(agora);
        const localStr = String((meta && meta.local) || `${modOrig.nome} → ${destInfo.destino}`);
        const regDlq = {
            ts: agora,
            dataMicro,
            dataMensagemIso: _obterIsoRapido(agora),
            owner: modOrig.id,
            moduloNome: modOrig.nome,
            destino: destInfo.destino,
            destinoId: destInfo.destinoId,
            destinosIds: destInfo.destinosIds,
            canal: String((meta && meta.canal) || 'Comunicador · DLQ (Falha)'),
            acao: String(acao || 'msg'),
            local: localStr,
            eventoUid: String(eventoUid || ''),
            erro: msgErr
        };
        _dlq.push(regDlq);
        if (_dlq.length > 50) _dlq.shift();
        /* Origem real -> Destino(s) final(is) real(is), indicando Comunicador · DLQ (Falha) como ponte/canal */
        const regTrDlq = !(meta && meta.naoRegistrarTrafego) ? _registrarTrafego({
            owner: modOrig.id,
            moduloNome: modOrig.nome,
            destino: destInfo.destino,
            destinoId: destInfo.destinoId,
            destinosIds: destInfo.destinosIds,
            canal: regDlq.canal,
            acao: `FALHA:${String(acao || 'msg')} (${msgErr.slice(0, 70)})`,
            prioridade: (meta && meta.prioridade) || 'alta',
            tipo: 'erro',
            eventoUid: eventoUid ? `dlq_${eventoUid}` : '',
            ts: agora,
            dataMicro
        }) : null;
        /* ADR-249: Se aba destino não estava em cache, tenta enriquecer título/domínio assincronamente in-place */
        const tidF = Number((meta && meta._tabDestinoId) || 0);
        if (tidF > 0 && !_cacheMetaAbas.has(tidF) && typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.get === 'function') {
            try {
                chrome.tabs.get(tidF, (tb) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    if (!tb) return;
                    registrarMetaAba(tidF, { titulo: tb.title, url: tb.url });
                    const dNovo = descreverAbaAmigavel(tb);
                    if (dNovo) {
                        regDlq.destino = dNovo;
                        regDlq.local = `${modOrig.nome} → ${dNovo}`;
                        if (regTrDlq) regTrDlq.destino = dNovo;
                    }
                });
            } catch (_) { }
        }
    };

    const limparDlq = () => {
        _dlq.length = 0;
        _falhasRecentesTs.length = 0;
        _ultimoErroTs = 0;
        return true;
    };

    const _registrarErroSeguranca = (owner, acao, motivo, detalhes = '') => {
        _stats.totalBloqueadosSeguranca++;
        const uid = `sec_${Date.now().toString(36)}_${++_seqCom}`;
        _registrarDlq(owner || 'desconhecido', acao || 'seguranca', uid, `${motivo}${detalhes ? ': ' + detalhes : ''}`, { destino: 'Núcleo (SW)', canal: 'Comunicador · Segurança', naoRegistrarTrafego: true });
        _registrarTrafego({ owner: String(owner || 'desconhecido'), moduloNome: String(owner || 'Desconhecido'), destino: 'Núcleo (SW)', destinoId: 'background', destinosIds: ['background'], canal: 'Comunicador · Segurança', acao: `SEGURANCA:${motivo} (${String(acao || 'msg')})`, prioridade: 'critica', tipo: 'erro', eventoUid: uid });
        if (_guardaLoop && !_guardaLoop.executarSemReentrancia('health_sec', () => true).executado) return;
        try {
            /* BUG-223: Usa receberRelatoPassivo() (metodo real do HealthCentral) como erro funcional/seguranca */
            const hc = root.JusGovInstanciaHealthCentral;
            const msgSec = `${motivo} (origem: ${String(owner || 'desconhecido')}${acao ? ', ação: ' + String(acao) : ''})`;
            if (hc && typeof hc.receberRelatoPassivo === 'function') {
                hc.receberRelatoPassivo('comunicador', {
                    ehBugProprio: false,
                    ehErroFuncional: true,
                    codigo: 'ERRO_SEGURANCA_COMUNICACAO',
                    mensagem: msgSec,
                    origem: 'comunicador',
                    owner: String(owner || 'desconhecido'),
                    acao: String(acao || ''),
                    eventoUid: uid
                });
            }
        } catch (_) { }
    };

    const validarAcessoModulo = (owner, acao = 'acesso') => {
        const mod = resolverModuloConhecido(owner);
        if (!mod) {
            _registrarErroSeguranca(owner || 'vazio', acao, 'modulo_desconhecido_bloqueado');
            return { ok: false, bloqueadoSeguranca: true, erro: 'modulo_desconhecido' };
        }
        const agora = Date.now();
        return { ok: true, modulo: mod, ts: agora, dataMicro: formatarMicroDataHora(agora) };
    };

    const envelopar = (owner, msg) => {
        if (!msg || typeof msg !== 'object') return msg;
        const agora = Date.now();
        if (!(msg && msg._monitorInterno === true)) _triadeCom.ultimaAtividadeTs = agora;
        const uid = msg.eventoUid ? String(msg.eventoUid) : (`com_${agora.toString(36)}_${++_seqCom}`);
        const owBruto = String(msg.owner || owner || '').trim();
        const mod = resolverModuloConhecido(owBruto);
        const acaoStr = String(msg.acao || msg.tipo || 'msg');
        if (!mod) {
            _registrarErroSeguranca(owBruto || 'vazio', acaoStr, 'modulo_desconhecido_bloqueado');
            return Object.assign({}, msg, { owner: owBruto || 'desconhecido', eventoUid: uid, _bloqueadoSeguranca: true, viaComunicacao: false });
        }
        let hopCount = msg.hopCount;
        let trilha = msg.trilha;
        if (_guardaLoop) {
            const chkLoop = _guardaLoop.verificarCadeiaCausal({ origem: mod.id, destino: msg.destino || 'runtime', acao: acaoStr, hopCount: msg.hopCount, trilha: msg.trilha });
            if (!chkLoop.ok) {
                _stats.totalBloqueadosLoop++;
                return Object.assign({}, msg, { owner: mod.id, eventoUid: uid, _bloqueadoLoop: true, motivoLoop: chkLoop.motivo, viaComunicacao: false });
            }
            hopCount = chkLoop.hopCount;
            trilha = chkLoop.trilha;
        }
        const extId = _obterExtIdSeguro();
        const tsMsg = Number(msg.dataMensagemTs || agora);
        const env = Object.assign({}, msg, {
            owner: mod.id, moduloNome: mod.nome, eventoUid: uid,
            eventHash: msg.eventHash ? String(msg.eventHash) : _hashLeve(`${mod.id}|${acaoStr}|${uid}`),
            extId, secMode: 'nativo_isolado', secKeyFp: _secKeyFp,
            secSig: _assinarEnvelope(extId, mod.id, acaoStr, uid, tsMsg),
            hopCount, trilha,
            prioridade: msg.prioridade || 'normal',
            dataMensagemTs: tsMsg,
            dataMensagemIso: msg.dataMensagemIso || _obterIsoRapido(tsMsg),
            dataMicro: msg.dataMicro || formatarMicroDataHora(tsMsg),
            viaComunicacao: true
        });
        _stats.porOwner[mod.id] = (_stats.porOwner[mod.id] || 0) + 1;
        const infoOndeEnv = _detectarOndeAtual();
        env._origemOnde = String(msg._origemOnde || msg.onde || infoOndeEnv.onde);
        env._origemPainelUi = Boolean(msg._origemPainelUi === true || infoOndeEnv.ehPainelUi);
        env._motivo = _inferirMotivoTrafego(msg, acaoStr);
        const ehMonIntEnv = Boolean((msg && msg._monitorInterno === true) || _ehAcaoInternaPainel(acaoStr, env._origemPainelUi));
        if (ehMonIntEnv) env._monitorInterno = true;
        const destEnv = _inferirDestinoTrafego(msg, acaoStr);
        const regTra = _registrarTrafego({
            owner: mod.id,
            moduloNome: mod.nome,
            destino: destEnv.destino,
            destinoId: destEnv.destinoId,
            destinosIds: destEnv.destinosIds,
            canal: String((msg && msg._canalReg) || 'Comunicador · IPC'),
            acao: acaoStr,
            prioridade: env.prioridade,
            tipo: msg.tipoTrafego || msg.severidade || '',
            eventoUid: uid,
            ts: agora,
            dataMicro: env.dataMicro,
            onde: env._origemOnde,
            motivo: env._motivo,
            origemPainelUi: env._origemPainelUi,
            monitorInterno: ehMonIntEnv,
            modoPainel: ehMonIntEnv ? String((msg && msg._modoPainel) || 'ativo') : ''
        });
        env._regTrafego = regTra;
        return env;
    };

    const validarEnvelopeRecebido = (env, sender = null) => {
        const extAtual = _obterExtIdSeguro();
        if (sender && sender.id && extAtual !== 'local_ctx' && String(sender.id) !== extAtual) {
            _registrarErroSeguranca(String(sender.id), env && (env.acao || env.tipo), 'origem_externa_rejeitada');
            return { ok: false, motivo: 'origem_externa_rejeitada' };
        }
        if (!env || typeof env !== 'object') { _registrarErroSeguranca('desconhecido', 'msg', 'envelope_invalido'); return { ok: false, motivo: 'envelope_invalido' }; }
        const ow = String(env.owner || '').trim();
        const mod = resolverModuloConhecido(ow);
        if (!mod) { _registrarErroSeguranca(ow || 'desconhecido', env.acao || env.tipo, 'modulo_desconhecido_recebido'); return { ok: false, motivo: 'modulo_desconhecido_recebido' }; }
        if (env.viaComunicacao === true && env.secSig) {
            const sigRec = String(env.secSig || '').trim().toLowerCase();
            const extEnv = String(env.extId || extAtual);
            const acaoEnv = String(env.acao || env.tipo || 'msg');
            const uidEnv = String(env.eventoUid || '');
            const tsEnv = Number(env.dataMensagemTs || 0);
            const baseEnv = `${extEnv}|${mod.id}|${acaoEnv}|${uidEnv}|${tsEnv}`;
            const esp = _assinarEnvelope(extEnv, mod.id, acaoEnv, uidEnv, tsEnv);
            const espLeg = _hash256Hex(_chavePerimetroManifesto, `envelope|${baseEnv}`);
            if (sigRec !== esp && sigRec !== espLeg) {
                _registrarErroSeguranca(mod.id, acaoEnv, 'assinatura_envelope_invalida');
                return { ok: false, motivo: 'assinatura_envelope_invalida' };
            }
        }
        return { ok: true, modulo: mod };
    };

    const registrarHandler = (acao, fn, opcoes = {}) => {
        const k = String(acao || '').trim();
        if (!k || typeof fn !== 'function') return false;
        if (!_handlers.has(k)) _handlers.set(k, []);
        _handlers.get(k).push({ fn, owner: String((opcoes && opcoes.owner) || 'local') });
        return true;
    };

    const removerHandler = (acao, fn) => {
        const arr = _handlers.get(String(acao || '').trim());
        if (!arr) return false;
        const idx = arr.findIndex((h) => h.fn === fn);
        if (idx >= 0) arr.splice(idx, 1);
        return idx >= 0;
    };

    /* A8: Despacha para todos os handlers registrados na ação local, isolando falhas individuais */
    const despacharLocal = (env, cb) => {
        const lista = env && env.acao ? _handlers.get(String(env.acao)) : null;
        if (!lista || lista.length === 0) return { atendido: false };
        const copia = lista.slice();
        const t0 = Date.now();
        const metaH = { owner: env.owner, eventoUid: env.eventoUid, transporte: 'memoria' };
        let respPrimaria;
        let erroPrimario = null;
        let teveResp = false;
        const promessas = [];
        for (let i = 0; i < copia.length; i++) {
            try {
                const r = copia[i].fn(_clonarSeguro(env), metaH);
                if (r && typeof r.then === 'function') {
                    promessas.push(r.then((val) => ({ ok: true, val }), (err) => { _registrarDlq(env.owner, env.acao, env.eventoUid, err); return { ok: false, err }; }));
                } else if (!teveResp && r !== undefined) {
                    respPrimaria = r;
                    teveResp = true;
                }
            } catch (e) {
                _registrarDlq(env.owner, env.acao, env.eventoUid, e);
                if (!erroPrimario) erroPrimario = e;
            }
        }
        _stats.totalMemoria++;
        _ultimoSucessoTs = Date.now();
        _stats.latenciaTotalMs += Math.max(0, _ultimoSucessoTs - t0);
        _stats.latenciaAmostras++;
        if (promessas.length > 0) {
            const pFinal = Promise.all(promessas).then((itens) => {
                if (teveResp) return respPrimaria;
                const okItem = itens.find((x) => x && x.ok && x.val !== undefined);
                if (okItem) return okItem.val;
                const okQualquer = itens.find((x) => x && x.ok);
                if (okQualquer) return okQualquer.val;
                if (typeof cb === 'function') return { ok: false };
                throw (itens[0] && itens[0].err) || erroPrimario || new Error('falha_handler_local');
            });
            if (typeof cb === 'function') {
                pFinal.then((r) => cb(r)).catch(() => cb({ ok: false }));
                return { atendido: true, resultado: undefined };
            }
            return { atendido: true, resultado: pFinal };
        }
        if (!teveResp && erroPrimario) {
            if (typeof cb === 'function') { cb({ ok: false, erro: String((erroPrimario && erroPrimario.message) || erroPrimario) }); return { atendido: true }; }
            return { atendido: true, resultado: Promise.reject(erroPrimario) };
        }
        if (typeof cb === 'function') { cb(respPrimaria); return { atendido: true, resultado: undefined }; }
        return { atendido: true, resultado: Promise.resolve(respPrimaria) };
    };

    /* ADR-244: Coordenador Singleton & Resiliência da Tríade (pré-fechamento, auto-recuperação interna + externa, verificação redundante e 0 duplicação) */
    const _triadeCoord = (() => {
        if (root.__JUSGOV_TRIADE_COORD__ && root.__JUSGOV_TRIADE_COORD__._v1) return root.__JUSGOV_TRIADE_COORD__;
        const _instancias = new Map();
        const _recuperadores = new Map();
        const _sondas = new Map();
        const _emRecuperacao = new Map();
        const _estadoMod = new Map();
        const _historico = [];
        let _seqInst = 0;
        const _totais = { preFechamentos: 0, falhasFechamento: 0, recupInternas: 0, recupExternas: 0, duplicacoesEvitadas: 0, verificacoesRedundantes: 0 };

        const _garantirEst = (id) => {
            const k = String(id || 'desconhecido').trim().toLowerCase();
            if (!_estadoMod.has(k)) {
                _estadoMod.set(k, {
                    id: k, estado: 'ativo', instanciaUid: '', instanciasAtivas: 0,
                    totalPreFechamentos: 0, totalFalhasFechamento: 0,
                    recupInternas: 0, recupExternas: 0, duplicacoesEvitadas: 0,
                    ultimoFechamentoTs: 0, ultimaRecuperacaoTs: 0, ultimaVerificacaoTs: 0,
                    ultimoMotivo: '', paresNotificadosUltimo: 0
                });
            }
            return _estadoMod.get(k);
        };
        const _gravarHist = (ev) => {
            _historico.unshift(Object.assign({ ts: Date.now() }, ev));
            if (_historico.length > 80) _historico.length = 80;
        };
        const estaInstanciaViva = (idRaw, instOpt = null) => {
            const k = String(idRaw || '').trim().toLowerCase();
            const alvo = instOpt || _instancias.get(k) || null;
            if (!alvo || typeof alvo !== 'object') return false;
            if (alvo._destruido === true) return false;
            if (typeof alvo.estaVivo === 'function') {
                try { return Boolean(alvo.estaVivo()); } catch (_) { return false; }
            }
            return true;
        };
        const registrarInstancia = (idRaw, inst, opcoes = {}) => {
            const k = String(idRaw || '').trim().toLowerCase();
            if (!k || !inst || typeof inst !== 'object') return false;
            const est = _garantirEst(k);
            const atual = _instancias.get(k);
            if (atual && atual !== inst && estaInstanciaViva(k, atual)) {
                _totais.duplicacoesEvitadas++;
                est.duplicacoesEvitadas++;
                try {
                    if (typeof atual.destruir === 'function') atual.destruir({ intencional: true, silencioso: true, motivo: 'substituicao_singleton' });
                    else atual._destruido = true;
                } catch (_) { }
            }
            if (!inst._triadeInstUid) inst._triadeInstUid = `${k}_${++_seqInst}_${Date.now().toString(36)}`;
            inst._destruido = false;
            _instancias.set(k, inst);
            est.instanciaUid = inst._triadeInstUid;
            est.instanciasAtivas = 1;
            est.estado = opcoes.recuperado ? 'recuperado' : 'ativo';
            est.ultimaVerificacaoTs = Date.now();
            return true;
        };
        const desregistrarInstancia = (idRaw, inst) => {
            const k = String(idRaw || '').trim().toLowerCase();
            if (!k) return false;
            const est = _garantirEst(k);
            if (!inst || _instancias.get(k) === inst) {
                _instancias.delete(k);
                est.instanciasAtivas = 0;
                est.estado = 'inativo';
            }
            return true;
        };
        const registrarRecuperadorExterno = (idRaw, fn) => {
            const k = String(idRaw || '').trim().toLowerCase();
            if (k && typeof fn === 'function') { _recuperadores.set(k, fn); return true; }
            return false;
        };
        const registrarSondaExterna = (idRaw, fn) => {
            const k = String(idRaw || '').trim().toLowerCase();
            if (k && typeof fn === 'function') { _sondas.set(k, fn); return true; }
            return false;
        };
        const notificarPreFechamento = (idRaw, meta = {}) => {
            const k = String(idRaw || '').trim().toLowerCase();
            const est = _garantirEst(k);
            const agora = Date.now();
            const intencional = Boolean(meta && meta.intencional === true);
            const motivo = String((meta && meta.motivo) || (intencional ? 'fechamento_intencional' : 'fechamento_inesperado'));
            const paresNotificados = [];
            const payloadPre = { tipo: 'pre_fechamento', moduloId: k, origem: k, motivo, intencional, ok: intencional, ts: agora };

            const tentarAvisar = (parId, instPar) => {
                if (!instPar || parId === k || instPar._destruido === true) return;
                try {
                    let avisado = false;
                    if (typeof instPar.receberSinalTriade === 'function') { instPar.receberSinalTriade(k, payloadPre); avisado = true; }
                    if (!intencional && parId === 'health_central' && typeof instPar.receberRelatoPassivo === 'function') {
                        instPar.receberRelatoPassivo(k, { ehBugProprio: false, ehErroFuncional: true, codigo: 'MODULO_PRE_FECHAMENTO', mensagem: `Pré-fechamento comunicado por ${k}: ${motivo}` });
                        avisado = true;
                    }
                    if (!intencional && parId === 'watchdog_paralelo' && typeof instPar.registrarFechamentoIndevido === 'function') {
                        instPar.registrarFechamentoIndevido(k, motivo, { preFechamento: true, origem: k });
                        avisado = true;
                    }
                    if (avisado && !paresNotificados.includes(parId)) paresNotificados.push(parId);
                } catch (_) { }
            };

            tentarAvisar('health_central', _instancias.get('health_central') || root.JusGovInstanciaHealthCentral);
            tentarAvisar('watchdog_paralelo', _instancias.get('watchdog_paralelo') || root.JusGovInstanciaWatchdogParalelo);
            if (k !== 'comunicador' && !estaComDestruido()) {
                try { receberSinalTriade(k, payloadPre); paresNotificados.push('comunicador'); } catch (_) { }
            }
            const monRef = _instancias.get('monitor_global') || root.JusGovInstanciaMonitorAutomateGlobal;
            const obsRef = _instancias.get('observer_barramento') || (monRef && monRef.observer);
            if (obsRef && k !== 'observer_barramento' && obsRef._destruido !== true && typeof obsRef.publicar === 'function') {
                try { obsRef.publicar('watchdog', payloadPre); paresNotificados.push('observer_barramento'); } catch (_) { }
            }

            if (!(meta && meta.silencioso)) {
                _totais.preFechamentos++;
                est.totalPreFechamentos++;
                est.ultimoFechamentoTs = agora;
                est.ultimoMotivo = motivo;
                est.paresNotificadosUltimo = paresNotificados.length;
                est.estado = intencional ? 'encerrado' : 'recuperando';
                _gravarHist({ evento: 'pre_fechamento', moduloId: k, motivo, intencional, paresNotificados });
                const modOrigPre = resolverModuloConhecido(k) || { id: k, nome: k };
                const alvosPre = paresNotificados.filter((p) => p && p !== 'comunicador');
                const destPre = _resolverListaDestinos(alvosPre.length > 0 ? alvosPre : ['health', 'watchdog']);
                _registrarTrafego({ owner: modOrigPre.id, moduloNome: modOrigPre.nome, destino: destPre.destino, destinoId: destPre.destinoId, destinosIds: destPre.destinosIds, canal: 'Comunicador · Memória (Resiliência)', acao: `PRE_FECHAMENTO:${modOrigPre.nome} (${motivo})`, prioridade: intencional ? 'normal' : 'alta', tipo: intencional ? 'info' : 'aviso' });
            }
            return { ok: true, moduloId: k, paresNotificados, ts: agora };
        };
        const registrarFalhaFechamento = (idRaw, erro) => {
            const k = String(idRaw || '').trim().toLowerCase();
            const est = _garantirEst(k);
            _totais.falhasFechamento++;
            est.totalFalhasFechamento++;
            _gravarHist({ evento: 'falha_fechamento', moduloId: k, erro: String((erro && erro.message) || erro || 'erro_fechamento') });
        };
        const executarRecuperacaoCoordenada = (idRaw, opcoes = {}) => {
            const k = String(idRaw || '').trim().toLowerCase();
            if (!k) return Promise.resolve({ ok: false, motivo: 'id_vazio' });
            const est = _garantirEst(k);
            if (_emRecuperacao.has(k)) {
                _totais.duplicacoesEvitadas++;
                est.duplicacoesEvitadas++;
                return _emRecuperacao.get(k);
            }
            const locksGlob = root.__jusgovRecoveryLocks || (root.__jusgovRecoveryLocks = new Map());
            const lockEx = locksGlob.get(k);
            if (lockEx && (Date.now() - lockEx.ts) < 3000 && !opcoes.ignorarLockExterno) {
                _totais.duplicacoesEvitadas++;
                est.duplicacoesEvitadas++;
                return Promise.resolve({ ok: estaInstanciaViva(k), coalescidoPorLock: true, moduloId: k, instanciasAtivas: estaInstanciaViva(k) ? 1 : 0 });
            }
            const tarefa = (async () => {
                const agora = Date.now();
                const meuLock = (!lockEx || !opcoes.ignorarLockExterno) ? { ts: agora, dono: String(opcoes.origem || 'triade_coord') } : null;
                if (meuLock) locksGlob.set(k, meuLock);
                est.estado = 'recuperando';
                let viaInterna = false, viaExterna = false, erroInterno = '', erroExterno = '';
                try {
                    if (!opcoes.forcarExterna && typeof opcoes.fnInterna === 'function') {
                        try {
                            const okInt = await opcoes.fnInterna();
                            if (okInt !== false && estaInstanciaViva(k)) {
                                viaInterna = true; _totais.recupInternas++; est.recupInternas++;
                            }
                        } catch (eI) { erroInterno = String((eI && eI.message) || eI); }
                    }
                    let disponivel = estaInstanciaViva(k);
                    const fnSonda = _sondas.get(k);
                    if (disponivel && typeof fnSonda === 'function') {
                        try { disponivel = Boolean(await fnSonda()); } catch (_) { disponivel = false; }
                    }
                    const fnExt = typeof opcoes.fnExterna === 'function' ? opcoes.fnExterna : _recuperadores.get(k);
                    if (!disponivel && typeof fnExt === 'function') {
                        try {
                            const okExt = await fnExt(opcoes.motivo || 'queda_detectada');
                            if (okExt !== false) {
                                viaExterna = true; _totais.recupExternas++; est.recupExternas++;
                            }
                        } catch (eE) { erroExterno = String((eE && eE.message) || eE); }
                    }
                    _totais.verificacoesRedundantes++;
                    let vivoFinal = estaInstanciaViva(k);
                    if (vivoFinal && typeof fnSonda === 'function') {
                        try { vivoFinal = Boolean(await fnSonda()); } catch (_) { vivoFinal = false; }
                    }
                    est.ultimaVerificacaoTs = Date.now();
                    est.instanciasAtivas = vivoFinal ? 1 : 0;
                    if (vivoFinal) {
                        est.estado = (viaInterna || viaExterna) ? 'recuperado' : 'ativo';
                        est.ultimaRecuperacaoTs = est.ultimaVerificacaoTs;
                        est.ultimoMotivo = String(opcoes.motivo || 'retomado');
                    } else {
                        est.estado = 'falha';
                        est.ultimoMotivo = erroExterno || erroInterno || 'indisponivel_apos_recuperacao';
                    }
                    _gravarHist({ evento: vivoFinal ? 'recuperacao_ok' : 'recuperacao_falha', moduloId: k, origem: String(opcoes.origem || 'triade_coord'), viaInterna, viaExterna, vivoFinal, erroInterno, erroExterno });
                    const origRecRaw = String(opcoes.origem || 'watchdog').replace(/^auto_recuperacao_/, '');
                    const modOrigRec = resolverModuloConhecido(origRecRaw) || resolverModuloConhecido(k) || { id: 'watchdog', nome: 'Guardião' };
                    const destRec = _resolverListaDestinos(k === 'comunicador' ? ['health', 'watchdog'] : [k]);
                    _registrarTrafego({ owner: modOrigRec.id, moduloNome: modOrigRec.nome, destino: destRec.destino, destinoId: destRec.destinoId, destinosIds: destRec.destinosIds, canal: 'Comunicador · Memória (Resiliência)', acao: `${vivoFinal ? 'RECUPERACAO_OK' : 'RECUPERACAO_FALHA'}:${k}${viaInterna ? ' (interna)' : (viaExterna ? ' (externa)' : '')}`, prioridade: vivoFinal ? 'alta' : 'critica', tipo: vivoFinal ? 'aviso' : 'erro' });
                    return { ok: vivoFinal, moduloId: k, viaInterna, viaExterna, instanciasAtivas: est.instanciasAtivas, erro: vivoFinal ? '' : est.ultimoMotivo };
                } finally {
                    _emRecuperacao.delete(k);
                    try { if (meuLock && locksGlob.get(k) === meuLock) locksGlob.delete(k); } catch (_) { }
                }
            })();
            _emRecuperacao.set(k, tarefa);
            return tarefa;
        };
        const verificarDisponibilidadeRedundante = async (idsAlvo = null) => {
            const lista = Array.isArray(idsAlvo) && idsAlvo.length > 0
                ? idsAlvo.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean)
                : Array.from(new Set([..._instancias.keys(), ..._recuperadores.keys(), ..._sondas.keys()]));
            const resultados = {};
            for (const k of lista) {
                _totais.verificacoesRedundantes++;
                const est = _garantirEst(k);
                const ehSomenteSonda = !_instancias.has(k) && !_recuperadores.has(k) && _sondas.has(k);
                const vivoLocal = ehSomenteSonda ? true : estaInstanciaViva(k);
                let vivoSonda = vivoLocal;
                const fnS = _sondas.get(k);
                if (typeof fnS === 'function') {
                    try { const rS = await fnS(); vivoSonda = (rS && typeof rS === 'object') ? (rS.ok !== false) : Boolean(rS); } catch (_) { vivoSonda = false; }
                }
                if (ehSomenteSonda) est.somenteSonda = true;
                if (vivoLocal && vivoSonda) {
                    est.instanciasAtivas = ehSomenteSonda ? 0 : 1;
                    if (est.estado !== 'recuperado') est.estado = 'ativo';
                    est.ultimaVerificacaoTs = Date.now();
                    resultados[k] = { ok: true, recuperado: false, estado: est.estado, instanciasAtivas: est.instanciasAtivas };
                } else {
                    const rRec = await executarRecuperacaoCoordenada(k, { origem: 'verificacao_redundante', motivo: !vivoLocal ? 'instancia_inativa' : 'sonda_falhou' });
                    resultados[k] = { ok: Boolean(rRec && rRec.ok), recuperado: Boolean(rRec && rRec.ok && (rRec.viaInterna || rRec.viaExterna)), viaInterna: Boolean(rRec && rRec.viaInterna), viaExterna: Boolean(rRec && rRec.viaExterna), estado: est.estado, instanciasAtivas: est.instanciasAtivas };
                }
            }
            const todosOk = Object.keys(resultados).every((id) => resultados[id].ok);
            return { ok: todosOk, totalVerificados: lista.length, resultados, totais: Object.assign({}, _totais), ts: Date.now() };
        };
        const obterResumoResiliencia = () => {
            const modulos = {};
            _estadoMod.forEach((est, k) => {
                const ehSonda = Boolean(est.somenteSonda || (!_instancias.has(k) && !_recuperadores.has(k) && _sondas.has(k)));
                const vivo = ehSonda ? (est.estado !== 'falha') : estaInstanciaViva(k);
                modulos[k] = Object.assign({}, est, { vivo, somenteSonda: ehSonda, instanciasAtivas: ehSonda ? 0 : (vivo ? 1 : 0) });
            });
            const gerenciados = Object.values(modulos).filter((m) => !m.somenteSonda);
            return {
                ok: gerenciados.every((m) => m.vivo !== false),
                totais: Object.assign({}, _totais),
                modulos,
                historicoRecente: _historico.slice(0, 20),
                ts: Date.now()
            };
        };
        const resetarParaTestes = () => {
            _instancias.clear(); _recuperadores.clear(); _sondas.clear(); _emRecuperacao.clear(); _estadoMod.clear();
            if (root.__jusgovRecoveryLocks && typeof root.__jusgovRecoveryLocks.clear === 'function') root.__jusgovRecoveryLocks.clear();
            _historico.length = 0;
            Object.keys(_totais).forEach((k) => { _totais[k] = 0; });
            return true;
        };
        const coord = {
            _v1: true, estaInstanciaViva, registrarInstancia, desregistrarInstancia,
            obterInstanciaAtiva: (idRaw) => _instancias.get(String(idRaw || '').trim().toLowerCase()) || null,
            registrarRecuperadorExterno, registrarSondaExterna,
            notificarPreFechamento, registrarFalhaFechamento,
            executarRecuperacaoCoordenada, verificarDisponibilidadeRedundante,
            obterResumoResiliencia, resetarParaTestes
        };
        root.__JUSGOV_TRIADE_COORD__ = coord;
        return coord;
    })();
    let _comDestruido = false;
    const estaComDestruido = () => _comDestruido === true;

    const receberSinalTriade = (origem, payload = {}) => {
        const k = String(origem || '').toLowerCase();
        if (_triadeCom.pares[k]) { _triadeCom.pares[k].ultimoPassivoTs = Date.now(); _triadeCom.pares[k].ok = payload.ok !== false; _triadeCom.pares[k].ultimoTipo = String(payload.tipo || 'sinal'); }
        const modOrig = resolverModuloConhecido(k) || { id: k || 'triade', nome: k || 'Tríade' };
        /* Destinos finais reais da Tríade (Comunicador atua como ponte/meio, não como destino final isolado) */
        const alvosTri = modOrig.id === 'health' ? ['watchdog', 'monitor'] : (modOrig.id === 'watchdog' ? ['health', 'monitor'] : ['health', 'watchdog']);
        const destTri = _resolverListaDestinos(alvosTri);
        _registrarTrafego({ owner: modOrig.id, moduloNome: modOrig.nome, destino: destTri.destino, destinoId: destTri.destinoId, destinosIds: destTri.destinosIds, canal: 'Comunicador · Memória (Tríade)', acao: `TRIADE_SINAL:${String(payload.tipo || 'sinal')}`, prioridade: payload.prioridade || (payload.ok === false ? 'alta' : 'normal'), tipo: payload.ok === false ? 'aviso' : 'triade' });
        return { ok: true, self: 'comunicador', prioridade: 2 };
    };

    const enviarPulsoOciosoTudoCerto = (deadline = null) => {
        if (typeof document !== 'undefined' && document.hidden) { _triadeCom.pulsosPoupados++; return _triadeCom; }
        if (deadline && typeof deadline.timeRemaining === 'function' && deadline.timeRemaining() < 4) { _triadeCom.pulsosPoupados++; return _triadeCom; }
        const agora = Date.now();
        if (_triadeCom.totalPulsosOciosos > 0 && (agora - _triadeCom.ultimaAtividadeTs) < 10000) {
            _triadeCom.pulsosPoupados++; _triadeCom.backoffMs = Math.min(120000, _triadeCom.backoffMs * 2); return _triadeCom;
        }
        _triadeCom.ultimoPulsoOciosoTs = agora; _triadeCom.totalPulsosOciosos++; _triadeCom.backoffMs = Math.min(120000, _triadeCom.backoffMs * 2);
        const destinosPulso = [];
        const hc = root.JusGovInstanciaHealthCentral;
        if (hc && _triadeCoord.estaInstanciaViva('health_central', hc) && typeof hc.receberSinalTriade === 'function') {
            hc.receberSinalTriade('comunicador', { tipo: 'tudo_certo', prioridade: 2, owner: 'comunicador', ok: true });
            _triadeCom.pares.health.ultimoAtivoTs = agora; _triadeCom.pares.health.ok = true;
            destinosPulso.push('health');
        } else if (hc && hc._destruido === true) {
            _triadeCom.pares.health.ok = false;
            _triadeCoord.executarRecuperacaoCoordenada('health_central', { origem: 'comunicador', motivo: 'pulso_par_health_inativo' }).catch(() => { });
        }
        const wd = root.JusGovInstanciaWatchdogParalelo;
        if (wd && _triadeCoord.estaInstanciaViva('watchdog_paralelo', wd) && typeof wd.receberSinalTriade === 'function') {
            wd.receberSinalTriade('comunicador', { tipo: 'tudo_certo', prioridade: 2, owner: 'comunicador', ok: true });
            _triadeCom.pares.watchdog.ultimoAtivoTs = agora; _triadeCom.pares.watchdog.ok = true;
            destinosPulso.push('watchdog');
        } else if (wd && wd._destruido === true) {
            _triadeCom.pares.watchdog.ok = false;
            _triadeCoord.executarRecuperacaoCoordenada('watchdog_paralelo', { origem: 'comunicador', motivo: 'pulso_par_watchdog_inativo' }).catch(() => { });
        }
        const destP = _resolverListaDestinos(destinosPulso.length > 0 ? destinosPulso : ['health', 'watchdog']);
        _registrarTrafego({ owner: 'comunicador', moduloNome: 'Comunicador', destino: destP.destino, destinoId: destP.destinoId, destinosIds: destP.destinosIds, canal: 'Comunicador · Memória (Tríade)', acao: destinosPulso.length > 0 ? 'TRIADE_PULSO_TUDO_CERTO' : 'TRIADE_PULSO_OCIOSO', prioridade: destinosPulso.length > 0 ? 'normal' : 'baixa', tipo: 'triade' });
        return _triadeCom;
    };

    /* M1: Rastreia handle do pulso de boot para cancelamento seguro no destruir() */
    let _timerPulsoBoot = 0;
    let _idlePulsoBoot = 0;
    const _dispararPulsoBoot = (dl) => { _timerPulsoBoot = 0; _idlePulsoBoot = 0; if (!_comDestruido) enviarPulsoOciosoTudoCerto(dl); };
    if (typeof root.requestIdleCallback === 'function') { try { _idlePulsoBoot = root.requestIdleCallback(_dispararPulsoBoot, { timeout: 5000 }); } catch (_) { } }
    else if (typeof setTimeout === 'function') { try { _timerPulsoBoot = setTimeout(() => _dispararPulsoBoot(null), 15000); } catch (_) { } }

    const _garantirPayloadClonavel = (obj) => {
        if (!obj || typeof obj !== 'object') return obj;
        const limpo = Object.assign({}, obj);
        if ('_regTrafego' in limpo) delete limpo._regTrafego;
        try { return structuredClone(limpo); } catch (_) { try { return JSON.parse(JSON.stringify(limpo)); } catch (_e2) { return limpo; } }
    };

    const enviarRuntime = (owner, msg, cb) => {
        if (_comDestruido && root.JusGovComunicador && typeof root.JusGovComunicador.tentarAutoRecuperacao === 'function') root.JusGovComunicador.tentarAutoRecuperacao('auto_recuperacao_em_envio');
        const env = envelopar(owner, msg);
        if (env && (env._bloqueadoSeguranca || env._bloqueadoLoop)) {
            const resBlq = { ok: false, bloqueadoSeguranca: Boolean(env._bloqueadoSeguranca), bloqueadoLoop: Boolean(env._bloqueadoLoop), erro: env._bloqueadoLoop ? env.motivoLoop : 'modulo_desconhecido' };
            if (typeof cb === 'function') { cb(resBlq); return undefined; }
            return Promise.resolve(resBlq);
        }
        if (env && env.dedup) {
            const agora = Date.now();
            if (_dedupMap.size > 64) _dedupMap.forEach((ts, k) => { if ((agora - ts) > 1000) _dedupMap.delete(k); });
            const chD = `${env.eventoUid}|${env.eventHash}`, ant = _dedupMap.get(chD);
            if (ant && (agora - ant) < 250) { _stats.totalDedup++; if (typeof cb === 'function') { cb({ ok: true, deduplicado: true }); return undefined; } return Promise.resolve({ ok: true, deduplicado: true }); }
            _dedupMap.set(chD, agora);
        }
        const local = despacharLocal(env, cb);
        if (local.atendido) {
            if (env && env._regTrafego) env._regTrafego.canal = 'Comunicador · Memória';
            return local.resultado;
        }
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return undefined;
        _stats.totalIpc++; const t0 = Date.now();
        /* Respeita flag opcional de broadcast silencioso quando não há receptor aberto (paridade com enviarAba) */
        const metaDlqRt = { destino: env._regTrafego && env._regTrafego.destino, destinos: env._regTrafego && env._regTrafego.destinosIds, canal: 'Comunicador · IPC (Falha)', silenciarSemReceptor: Boolean(msg && msg._silenciarSemReceptor === true) };
        if (typeof cb === 'function') {
            return chrome.runtime.sendMessage(_garantirPayloadClonavel(env), (r) => {
                _stats.latenciaTotalMs += Math.max(0, Date.now() - t0); _stats.latenciaAmostras++;
                if (chrome.runtime && chrome.runtime.lastError) _registrarDlq(env.owner, env.acao, env.eventoUid, chrome.runtime.lastError.message, metaDlqRt);
                else _ultimoSucessoTs = Date.now();
                cb(r);
            });
        }
        const p = chrome.runtime.sendMessage(_garantirPayloadClonavel(env));
        if (p && typeof p.then === 'function') p.then(() => { _ultimoSucessoTs = Date.now(); _stats.latenciaTotalMs += Math.max(0, _ultimoSucessoTs - t0); _stats.latenciaAmostras++; }).catch((e) => _registrarDlq(env.owner, env.acao, env.eventoUid, e, metaDlqRt));
        return p;
    };

    /* AUD-31: Envia mensagem para aba consumindo chrome.runtime.lastError automaticamente em callbacks */
    const enviarAba = (owner, tabId, msg, arg3, arg4) => {
        if (_comDestruido && root.JusGovComunicador && typeof root.JusGovComunicador.tentarAutoRecuperacao === 'function') root.JusGovComunicador.tentarAutoRecuperacao('auto_recuperacao_em_envio_aba');
        const descAbaDest = descreverAbaAmigavel(tabId);
        const msgAba = Object.assign({}, msg || {}, { _tabDestinoId: tabId, _canalReg: 'Comunicador · IPC Aba' });
        const envBruto = envelopar(owner, msgAba);
        const env = _garantirPayloadClonavel(envBruto);
        if (tabId && !_cacheMetaAbas.has(Number(tabId)) && typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.get === 'function') {
            try {
                chrome.tabs.get(Number(tabId), (tb) => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                    if (!tb) return;
                    registrarMetaAba(tabId, { titulo: tb.title, url: tb.url });
                    if (envBruto && envBruto._regTrafego) envBruto._regTrafego.destino = descreverAbaAmigavel(tb);
                });
            } catch (_) { }
        }
        if (env && (env._bloqueadoSeguranca || env._bloqueadoLoop)) return Promise.resolve({ ok: false, bloqueadoSeguranca: Boolean(env._bloqueadoSeguranca), bloqueadoLoop: Boolean(env._bloqueadoLoop) });
        if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.sendMessage !== 'function') return undefined;
        _stats.totalIpc++;
        const metaDlqAba = { _tabDestinoId: tabId, destino: descAbaDest, canal: 'Comunicador · IPC Aba (Falha)', silenciarSemReceptor: Boolean(msg && msg._silenciarSemReceptor === true) };
        const envolverCbAba = (fnCb) => (resp) => {
            try {
                if (chrome.runtime && chrome.runtime.lastError) _registrarDlq(env.owner, env.acao, env.eventoUid, chrome.runtime.lastError.message, metaDlqAba);
                else _ultimoSucessoTs = Date.now();
            } catch (_) { }
            fnCb(resp);
        };
        /* KRN-01: Modo Promise em enviarAba tambem registra latencia + DLQ e evita UnhandledPromiseRejection em abas fechadas */
        const t0Aba = Date.now();
        const envolverPromAba = (pAba) => {
            if (pAba && typeof pAba.then === 'function') {
                pAba.then(() => { _ultimoSucessoTs = Date.now(); _stats.latenciaTotalMs += Math.max(0, _ultimoSucessoTs - t0Aba); _stats.latenciaAmostras++; })
                    .catch((e) => _registrarDlq(env.owner, env.acao, env.eventoUid, e, metaDlqAba));
            }
            return pAba;
        };
        if (arg4 !== undefined) return chrome.tabs.sendMessage(tabId, env, arg3, typeof arg4 === 'function' ? envolverCbAba(arg4) : arg4);
        if (arg3 !== undefined) {
            if (typeof arg3 === 'function') return chrome.tabs.sendMessage(tabId, env, envolverCbAba(arg3));
            return envolverPromAba(chrome.tabs.sendMessage(tabId, env, arg3));
        }
        return envolverPromAba(chrome.tabs.sendMessage(tabId, env));
    };

    const obterCanal = (idCanonico) => {
        const mod = resolverModuloConhecido(idCanonico);
        if (!mod) {
            _registrarErroSeguranca(idCanonico || 'vazio', 'obter_canal', 'canal_modulo_desconhecido');
            /* Invoca callback se fornecido para nunca causar deadlock em wrappers Promise de enviarRuntimeSegura/enviarAbaSegura */
            const resBlq = { ok: false, bloqueadoSeguranca: true, erro: 'modulo_desconhecido' };
            const blqRt = (_msg, cb) => { if (typeof cb === 'function') { try { cb(resBlq); } catch (_) { } return undefined; } return Promise.resolve(resBlq); };
            const blqAba = (_tabId, _msg, a3, a4) => { const cb = typeof a4 === 'function' ? a4 : (typeof a3 === 'function' ? a3 : null); if (cb) { try { cb(resBlq); } catch (_) { } return undefined; } return Promise.resolve(resBlq); };
            return Object.freeze({ id: 'desconhecido', nome: 'Desconhecido', enviarRuntime: blqRt, enviarAba: blqAba });
        }
        if (_canaisCache.has(mod.id)) return _canaisCache.get(mod.id);
        const canal = Object.freeze({
            id: mod.id,
            nome: mod.nome,
            enviarRuntime: (msg, cb) => enviarRuntime(mod.id, msg, cb),
            enviarAba: (tabId, msg, a3, a4) => enviarAba(mod.id, tabId, msg, a3, a4)
        });
        _canaisCache.set(mod.id, canal);
        return canal;
    };

    root.JusGovComunicador = {
        _v1: true,
        formatarMicroDataHora, resolverModuloConhecido, validarAcessoModulo,
        obterIdentidadeModulo: resolverModuloConhecido,
        /* Listar Modulos Conhecidos no escopo do modulo */
        listarModulosConhecidos() { return CATALOGO_MODULOS_CONHECIDOS; },
        envelopar, validarEnvelopeRecebido, obterCanal,
        obterChaveSeguranca, obterMetadadosSeguranca, calcularChaveSeguranca,
        derivarSubchaveModulo, assinarDados, verificarAssinatura,
        inicializarChaveSegurancaSessao, definirChaveSegurancaSessao: _aplicarRegistroChaveSessao,
        obterRegistroChaveSessaoInterno,
        registrarHandler, removerHandler, receberSinalTriade, enviarPulsoOciosoTudoCerto,
        /* Obter Status Triade no escopo do modulo */
        obterStatusTriade() { return _triadeCom; },
        /* Obter Estado Atividade no escopo do modulo */
        obterEstadoAtividade(janelaIdleMs = 15000) {
            const ult = Number(_triadeCom.ultimaAtividadeTs || 0);
            const jan = Math.max(1000, Number(janelaIdleMs) || 15000);
            const emIdle = !(ult > 0 && (Date.now() - ult) <= jan);
            return {
                modulo: 'comunicador',
                online: true,
                ultimoTrabalhoTs: ult,
                totalTrabalhos: Number(_stats.totalMemoria || 0) + Number(_stats.totalIpc || 0),
                emIdle,
                trabalhandoAtivo: !emIdle
            };
        },
        ultimasMensagens: _ultimas,
        ultimasMonitorInterno: _ultimasMonitorInterno,
        registrarMetaAba,
        descreverAbaAmigavel,
        registrarTrafegoPonte,
        registrarTrafegoRecebido,
        obterTrafegoRecente,
        limparDlq,
        definirStartupTs(ts) { const n = Number(ts || 0); if (n > 0) _addonStartupTs = n; return _addonStartupTs; },
        obterStartupTs() { return _addonStartupTs; },
        purgarErrosExpirados: _purgarDlqExpirada,
        assinarTrafego(fn) {
            if (typeof fn !== 'function') return () => {};
            _ouvintesTrafego.add(fn);
            return () => _ouvintesTrafego.delete(fn);
        },
        obterEstatisticaMemoria() {
            return {
                ultimas: _ultimas.length,
                ultimasPainel: _ultimasMonitorInterno.length,
                dlq: _dlq.length,
                dedup: _dedupMap.size,
                cacheAbas: _cacheMetaAbas.size,
                subchaves: _subchavesCache.size,
                canais: _canaisCache.size
            };
        },
        podarCachesMemoria(opcoes = {}) {
            const agora = Date.now();
            const maxIdadeDedup = Number((opcoes && opcoes.maxIdadeDedupMs) || 30000);
            const maxIdadeAbas = Number((opcoes && opcoes.maxIdadeAbasMs) || 600000);
            let removidos = 0;
            removidos += _purgarDlqExpirada(agora);
            _dedupMap.forEach((ts, k) => { if ((agora - ts) > maxIdadeDedup) { _dedupMap.delete(k); removidos++; } });
            _cacheMetaAbas.forEach((v, k) => { if (v && (v.fechada || (agora - (v.ts || 0)) > maxIdadeAbas)) { _cacheMetaAbas.delete(k); removidos++; } });
            if (_subchavesCache.size > 32) { removidos += _subchavesCache.size; _subchavesCache.clear(); }
            if (opcoes && opcoes.agressivo) {
                if (_ultimas.length > 80) { removidos += (_ultimas.length - 80); _ultimas.splice(0, _ultimas.length - 80); }
                if (_ultimasMonitorInterno.length > 40) { removidos += (_ultimasMonitorInterno.length - 40); _ultimasMonitorInterno.splice(0, _ultimasMonitorInterno.length - 40); }
            }
            return { ok: true, removidos, atual: root.JusGovComunicador.obterEstatisticaMemoria() };
        },
        /* Obter Metricas no escopo do modulo */
        obterMetricas() {
            const agora = Date.now();
            _purgarDlqExpirada(agora);
            const falhasAtivasAgora = _falhasRecentesTs.filter((t) => (agora - t) <= 10000).length;
            const emFalhaAtiva = falhasAtivasAgora > 0;
            const media = _stats.latenciaAmostras > 0 ? Math.round((_stats.latenciaTotalMs / _stats.latenciaAmostras) * 100) / 100 : 0;
            return {
                totalMemoria: _stats.totalMemoria, totalIpc: _stats.totalIpc, totalDedup: _stats.totalDedup,
                totalFalhas: _stats.totalFalhas, totalBloqueadosSeguranca: _stats.totalBloqueadosSeguranca,
                totalBloqueadosLoop: _stats.totalBloqueadosLoop, clonesRapidos: _stats.clonesRapidos,
                pulsosPoupados: _triadeCom.pulsosPoupados, dlqCount: _dlq.length,
                ultimoErroTs: _ultimoErroTs,
                ultimoErroMicro: _ultimoErroTs > 0 ? formatarMicroDataHora(_ultimoErroTs) : '',
                ultimoSucessoTs: _ultimoSucessoTs,
                falhasAtivasAgora,
                emFalhaAtiva,
                latenciaMediaMs: media,
                porOwner: Object.assign({}, _stats.porOwner),
                dlq: _dlq.slice(-50).reverse(),
                concorrencia: _guardaLoop ? _guardaLoop.obterMetricas() : null
            };
        },
        enviarRuntime, enviarAba,
        /* Executa rotina operacional: enviar runtime segura */
        enviarRuntimeSegura(owner, msg, cb) {
            return obterCanal(owner).enviarRuntime(msg, cb);
        },
        /* Executa rotina operacional: enviar aba segura */
        enviarAbaSegura(owner, tabId, msg, a3, a4) {
            return obterCanal(owner).enviarAba(tabId, msg, a3, a4);
        },
        triadeCoord: _triadeCoord,
        estaVivo() { return !_comDestruido; },
        tentarAutoRecuperacao(motivo = 'auto_recuperacao_interna') {
            _comDestruido = false;
            root.JusGovComunicador._destruido = false;
            _triadeCoord.registrarInstancia('comunicador', root.JusGovComunicador, { recuperado: true });
            try { receberSinalTriade('comunicador', { tipo: 'auto_recuperado', motivo, ok: true }); } catch (_) { }
            return true;
        },
        destruir(opcoes = {}) {
            const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
            const intencional = Boolean(opts.intencional === true);
            const motivo = String(opts.motivo || (intencional ? 'encerramento_intencional' : 'fechamento_inesperado'));
            try {
                _triadeCoord.notificarPreFechamento('comunicador', { intencional, motivo, silencioso: Boolean(opts.silencioso) });
                if (_timerPulsoBoot) { clearTimeout(_timerPulsoBoot); _timerPulsoBoot = 0; }
                if (_idlePulsoBoot && typeof root.cancelIdleCallback === 'function') { try { root.cancelIdleCallback(_idlePulsoBoot); } catch (_) { } _idlePulsoBoot = 0; }
                _dedupMap.clear();
                _canaisCache.clear();
                if (intencional) {
                    _handlers.clear();
                    _ouvintesTrafego.clear();
                    _ultimas.length = 0;
                    _ultimasMonitorInterno.length = 0;
                    _dlq.length = 0;
                    _cacheMetaAbas.clear();
                    _subchavesCache.clear();
                }
                _comDestruido = true;
                root.JusGovComunicador._destruido = true;
                _triadeCoord.desregistrarInstancia('comunicador', root.JusGovComunicador);
                if (!intencional && opts.autoRecuperar !== false) {
                    _triadeCoord.executarRecuperacaoCoordenada('comunicador', {
                        origem: 'auto_recuperacao_comunicador', motivo,
                        fnInterna: () => root.JusGovComunicador.tentarAutoRecuperacao(motivo)
                    }).catch(() => { });
                }
                return true;
            } catch (errD) {
                _triadeCoord.registrarFalhaFechamento('comunicador', errD);
                return false;
            }
        }
    };
    /* ENG-01: NULL_OBJECT do Comunicador para degradação segura */
    root.JusGovComunicador.NULL_OBJECT = Object.freeze({
        obterCanal: () => ({ enviarRuntime: async () => ({ ok: false }), enviarAba: async () => ({ ok: false }) }),
        registrarHandler: () => false,
        removerHandler: () => false,
        enviarRuntimeSegura: async () => ({ ok: false }),
        enviarAbaSegura: async () => ({ ok: false }),
        estaVivo: () => false,
        destruir: () => true
    });
    root.JusGovComunicador._destruido = false;
    _triadeCoord.registrarInstancia('comunicador', root.JusGovComunicador);
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : window));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "lib_comunicador";
        const reg = rootRes.__JUSGOV_MOD_RESILIENCIA__ || (rootRes.__JUSGOV_MOD_RESILIENCIA__ = Object.create(null));
        let _profSinal = 0;
        let _seqSinal = 0;
        const _hashEvento = (txt) => {
            let h = 0x811c9dc5;
            const s = String(txt || '').slice(0, 240);
            for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
            return h.toString(16).padStart(8, '0');
        };
        const _despacharViaLocal = (ehAbort, msg, payload) => {
            try {
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComunicacao === 'function') {
                    const ackL = monObs.enviarComunicacao({
                        origem: MOD_ID,
                        destino: ehAbort ? 'watchdog_paralelo' : 'health_central',
                        acao: ehAbort ? 'registrar_fechamento_indevido' : 'relato_passivo',
                        payload,
                        eventoUid: payload.eventoUid,
                        eventHash: payload.eventHash
                    });
                    if (ackL && ackL.ok) return true;
                }
                if (rootRes.JusGovInstanciaHealthCentral && typeof rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo === 'function') {
                    rootRes.JusGovInstanciaHealthCentral.receberRelatoPassivo(MOD_ID, payload);
                    if (ehAbort && rootRes.JusGovInstanciaWatchdogParalelo && typeof rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido === 'function') {
                        rootRes.JusGovInstanciaWatchdogParalelo.registrarFechamentoIndevido(MOD_ID, msg, payload);
                    }
                    return true;
                }
                return false;
            } catch (_) { return false; }
        };
        const _despacharSinal = (ehAbort, codigo, mensagem, detalhes) => {
            if (_profSinal >= 2) return null;
            _profSinal++;
            try {
                const msg = String(mensagem || (ehAbort ? 'abort_modulo' : 'erro_modulo')).slice(0, 600);
                const eventHash = _hashEvento(`${MOD_ID}|${codigo}|${msg}`);
                const eventoUid = `mod_${Date.now().toString(36)}_${++_seqSinal}_${eventHash}`;
                const payload = Object.assign({
                    moduloId: MOD_ID,
                    origem: MOD_ID,
                    codigo: String(codigo || (ehAbort ? 'MODULO_ABORT' : 'BUG_INTERNO_MODULO')),
                    ehBugProprio: !(detalhes && detalhes.ehBugProprio === false),
                    mensagem: msg,
                    motivo: msg,
                    eventHash,
                    eventoUid
                }, (detalhes && typeof detalhes === 'object') ? detalhes : {});
                if (_despacharViaLocal(ehAbort, msg, payload)) {
                    return { ok: true, eventoUid, eventHash, transporte: 'direto_local' };
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    try {
                        chrome.runtime.sendMessage(Object.assign({
                            acao: ehAbort ? 'AUTOMATE_HEALTH_ABORT_MODULO' : 'AUTOMATE_HEALTH_REPORTAR_MODULO'
                        }, payload), () => { if (chrome.runtime) void chrome.runtime.lastError; });
                    } catch (_) { }
                }
                return { ok: true, eventoUid, eventHash, transporte: 'ipc_failback' };
            } catch (_) {
                return null;
            } finally {
                _profSinal = Math.max(0, _profSinal - 1);
            }
        };
        const _enviarComunicacaoModulo = (destino, acao, dados, opcoes) => {
            try {
                const opts = (opcoes && typeof opcoes === 'object') ? opcoes : {};
                const destNorm = String(destino || '*').trim().toLowerCase();
                const acaoNorm = String(acao || 'evento').trim();
                const monObs = rootRes.JusGovInstanciaMonitorAutomateGlobal && rootRes.JusGovInstanciaMonitorAutomateGlobal.observer;
                if (monObs && typeof monObs.enviarComPrioridade === 'function') {
                    return monObs.enviarComPrioridade(Object.assign({ origem: MOD_ID, destino: destNorm, acao: acaoNorm, payload: dados || {} }, opts));
                }
                if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                    return new Promise((resolve) => {
                        try {
                            chrome.runtime.sendMessage({
                                acao: 'AUTOMATE_COMUNICACAO_ENVIAR',
                                origem: MOD_ID,
                                destino: destNorm,
                                subacao: acaoNorm,
                                payload: dados || {},
                                modoAvisoEntrega: opts.modoAvisoEntrega,
                                ttlAvisoMs: opts.ttlAvisoMs,
                                timeoutRepasseMs: opts.timeoutRepasseMs,
                                solicitarConfirmacaoRepasse: Boolean(opts.solicitarConfirmacaoRepasse)
                            }, (resp) => {
                                if (chrome.runtime && chrome.runtime.lastError) { resolve({ ok: false, erro: chrome.runtime.lastError.message }); return; }
                                resolve(resp || { ok: false });
                            });
                        } catch (_) { resolve({ ok: false }); }
                    });
                }
                return Promise.resolve({ ok: false });
            } catch (_) {
                return Promise.resolve({ ok: false });
            }
        };
        reg[MOD_ID] = Object.freeze({
            moduloId: MOD_ID,
            origem: "src/lib/lib-comunicador.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
