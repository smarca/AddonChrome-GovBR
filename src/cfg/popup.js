/* ==========================================================================
 * ARQUIVO: src/cfg/popup.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * @MAPA-IA:
 * - Arquivo: src/cfg/popup.js
 * - Natureza: Controlador do Popup de Ação Rápida da Extensão (popup.html)
 * - Guarda de Idempotência: window.__JUSGOV_POPUP_CARREGADO__
 * - Sincronização: Lê/grava modoTurbo, urlsTurbo, manterFormatacaoBasica, nivelFiltroFormatacao e ativoAmpuletas em chrome.storage.sync + escuta storage.onChanged
 * - Regras / Seções: Seção 6.26 (slider condicional de nível de filtro), Seção 6.64 (idempotência e cabeçalho @MAPA-IA)
 *
 * DIRETIVAS DE GERACAO E MANUTENCAO IA [DEV - ENGENHARIA DE CODIGO]:
 * 1) DELIBERACAO PREVIA OBRIGATORIA: Jamais gerar codigo sem comando expresso;
 *    sugerir preliminarmente e na ordem exata: (a) Eventuais Correcoes,
 *    (b) Mudancas de Boas Praticas e (c) Novas Features.
 * 2) PRESERVACAO DOCUMENTAL ABSOLUTA: E terminantemente proibido apagar,
 *    resumir, ocultar ou encurtar comentarios no codigo-fonte. Todo comentario
 *    deve explicar exaustivamente o *porque* (regras de negocio, isolamento CSP,
 *    sincronismo em tempo real com o Service Worker e manipulacao da aba ativa)
 *    e nao apenas o *o que*.
 * 3) INTRA-COMENTARIOS DE RECONSTRUCAO (PSEUDOCODIGO INTERCALADO / BLUEPRINT):
 *    O fluxo de dados ("Passos") deve estar obrigatoriamente INTERCALADO
 *    dentro do corpo de cada metodo, permitindo recriar 100% do controlador do
 *    Popup do zero caso o codigo-fonte deixasse de existir.
 * 4) CODIFICACAO UTF-8 NATIVA DIRETA (ACENTOS E CEDILHAS REAIS): O codigo-fonte
 *    e os arquivos de interface utilizam a codificacao padrao UTF-8 com suporte
 *    nativo a acentos e cedilhas (ç, ã, é, etc.) diretamente no texto. E
 *    terminantemente PROIBIDO o uso de entidades HTML (como ç, õ, é)
 *    no codigo ou em templates visuais; entidades HTML devem ser extirpadas,
 *    sendo admitidas exclusivamente dentro de mascaras regex ou parsers de HTML bruto.
 * 5) INTEGRIDADE FUNCIONAL E COPIA SILENCIOSA: Proibido simplificar a base de 6
 *    estagios, remover suporte a Ctrl/Alt/Shift, exibir popups de "Copiado!" em
 *    copias simples ou inserir anotacoes de versao (ChronoSemVer) nos cabecalhos.
 * 6) SINCRONIZACAO OBRIGATORIA DE BLUE PRINT E SANDBOX: Toda alteracao de regra
 *    de negocio, mascara ou validacao deve manter obrigatoriamente atualizados e
 *    sincronizados o Blue Print (especificacao documental interna nos cabecalhos
 *    e na Central de Ajuda) e o SandBox (area de Testes interativos em
 *    options.html e bateria automatizada em debug.js), garantindo paridade entre
 *    exemplos validos e invalidos para homologacao imediata.
 *
 * ==========================================================================
 * [ESPECIFICACAO FUNCIONAL E REGRAS DE NEGOCIO -- HELP BLUEPRINT PERPETUO]
 * (Espelho integral da Central de Ajuda / Options para reconstrucao mutua)
 *
 * 1. SINCRONIZACAO BIDIRECIONAL COM O STORAGE E ABAS ABERTAS:
 * - Ao abrir o Popup, o script le o estado atual de "chrome.storage.sync"
 *   ("modoTurbo", "urlsTurbo", "ativoAmpuletas", "manterFormatacaoBasica") e
 *   atualiza a interface instantaneamente.
 * - Tambem escuta o evento "chrome.storage.onChanged" para que, se o usuario
 *   pressionar "Esc + Esc" ou alterar algo na aba de Opcoes, o Popup reflita
 *   a mudanca na mesma hora.
 *
 * 2. LOGICA INVERTIDA DO CHECKBOX "REMOVER FORMATACOES (TEXTO PURO)":
 * - Conforme diretriz de usabilidade, a opcao padrao de fabrica vem MARCADA
 *   como "Remover Formatacoes (Texto Puro)" (o que equivale internamente a
 *   "manterFormatacaoBasica = false").
 * - Quando o usuario DESMARCA a caixa "Remover Formatacoes", o sistema ativa
 *   "manterFormatacaoBasica = true" (preservando exclusivamente Negrito,
 *   Italico e Sublinhado nas copias subsequentes).
 *
 * 3. INCLUSAO / REMOCAO RAPIDA DO DOMINIO DA ABA ATIVA:
 * - Consulta "chrome.tabs.query({ active: true, currentWindow: true })" para
 *   identificar o hostname da aba atual (ex: "pje1g.trf1.jus.br") e permite
 *   incluir ou remover a mascara "*://pje1g.trf1.jus.br/*" na lista "urlsTurbo"
 *   com 1 clique.
 *
 * 4. OCULTACAO INTELIGENTE DA OPCAO "PJE TURBO":
 * - Estilos e Temas Personalizados sao exibidos apenas quando ha tema/regra compativel com a aba ativa.
 *   permanece oculto (display: none) a menos que a URL atual contenha "pje"
 *   ou ".jus.br", simplificando a interface em outros sites.
 *
 * 5. ICONE VETORIAL DINAMICO NO HTML (INTERATIVO):
 * - O icone no topo do Popup altera suas cores (fundo, borda e raio) de acordo
 *   com o modo escolhido para dar feedback claro de ativacao (Azul, Ambar ou Cinza).
 * ========================================================================== */

'use strict';

(typeof window.JusGovAguardarMontagemUI === 'function' ? window.JusGovAguardarMontagemUI : (fn) => document.addEventListener('DOMContentLoaded', fn))(() => {
    if (typeof window !== 'undefined' && window.__JUSGOV_POPUP_CARREGADO__) {
        return;
    }
    if (typeof window !== 'undefined') {
        window.__JUSGOV_POPUP_CARREGADO__ = true;
    }

    /* Passo 1.1: Mapear elementos de controle da interface do Popup com suporte a multiplas variantes de ID */
    const badgeStatusGeral = document.getElementById('badgeStatusGeral') || document.getElementById('statusBadge');
    const labelModoAtual = document.getElementById('labelModoAtual');
    const btnModoGlobal = document.getElementById('btnModoGlobal') || document.getElementById('btnGlobal');
    const btnModoUrl = document.getElementById('btnModoUrl') || document.getElementById('btnUrl');
    const btnModoDesligado = document.getElementById('btnModoDesligado') || document.getElementById('btnOff');
    const infoDominioAba = document.getElementById('infoDominioAba') || document.getElementById('currentDomain');
    const barraDominioAtual = document.getElementById('barraDominioAtual') || document.querySelector('.barra-dominio-atual');
    const btnAlternarDominioAba = document.getElementById('btnAlternarDominioAba') || document.getElementById('btnToggleDomain');
    const checkAmpuletas = document.getElementById('checkAmpuletas') || document.getElementById('chkAmpuletas');
    const containerAmpuletas = document.getElementById('containerAmpuletas');
    const tituloAmpuletas = document.getElementById('tituloAmpuletas');
    const subtituloAmpuletas = document.getElementById('subtituloAmpuletas');
    const resumoTemasCabecalhoPopup = document.getElementById('resumoTemasCabecalhoPopup');
    const listaTemasPopup = document.getElementById('listaTemasPopup');
    const motorEstilosPopup = (typeof JusGovModEstilosTemas === 'function') ? new JusGovModEstilosTemas({ ativo: true }) : null;
    let estadoEstilosPopup = null;
    let seqAtualizacaoEstilosPopup = 0;
    const containerAutomatePje = document.getElementById('containerAutomatePje');
    const subtituloAutomatePopup = document.getElementById('subtituloAutomatePopup');
    const checkAutomatePje = document.getElementById('checkAutomatePje');
    const barraAcoesAutomatePopup = document.getElementById('barraAcoesAutomatePopup');
    const listaContextosAutomatePopup = document.getElementById('listaContextosAutomatePopup');
    const btnRestaurarBarraAutomatePopup = document.getElementById('btnRestaurarBarraAutomatePopup');
    const btnAbrirStudioAutomatePopup = document.getElementById('btnAbrirStudioAutomatePopup');
    const btnNovoContextoAutomatePopup = document.getElementById('btnNovoContextoAutomatePopup');
    const grupoInativosPopup = document.getElementById('grupoInativosPopup');
    const btnIconeAutomateDesativado = document.getElementById('btnIconeAutomateDesativado');
    const iconeStatusMotorCopia = document.getElementById('iconeStatusMotorCopia');
    const iconeStatusAmpuletas = document.getElementById('iconeStatusAmpuletas');
    const iconeStatusAutomate = document.getElementById('iconeStatusAutomate');
    const btnAbrirOpcoes = document.getElementById('btnAbrirOpcoes') || document.getElementById('btnOptions');
    const btnBugsOnline = document.getElementById('btnBugsOnline');
    const rodapeProdutividadeOnline = document.getElementById('rodapeProdutividadeOnline');
    const selectPerfilPopup = document.getElementById('selectPerfilPopup');
    const avisoMiniTipPopup = document.getElementById('avisoMiniTipPopup');

    /* Mapear elementos do icone SVG para alterar cor dinamicamente */
    const iconeBg = document.getElementById('iconeBg');
    const iconeRaio = document.getElementById('iconeRaio');

    let urlAbaAtual = '';
    let idAbaAtual = 0;
    let hostnameAbaAtual = '';
    let mascaraDominioAbaAtual = '';
    let cacheSubOrigensAba = [];
    let subOrigensConsultadasTabId = 0;
    let capturaRedeOrigensAtiva = false;
    let cacheUrlsTurbo = [];
    let cacheUrlsTurboExcecoes = (typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES)) ? [...JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES] : [];
    let modoOperacionalAtual = 'global';

    /*
     * FUNCAO: adicionarOuvinteSeguro
     * OBJETIVO DE RECONSTRUCAO: Impedir excecoes fatais "TypeError: Cannot read
     * properties of null (reading 'addEventListener')" verificando a existencia
     * fisica da referencia DOM antes de acoplar o listener.
     */
    function adicionarOuvinteSeguro(elemento, evento, callback) {
        /* Passo 1.2: Validar se a referencia do elemento nao e nula nem indefinida */
        if (elemento && typeof elemento.addEventListener === 'function') {
            elemento.addEventListener(evento, callback);
        }
    }

    const _popUi = (typeof window !== 'undefined' && window.JusGovPopupUiHelpers) || {};
    const aplicarIndicadorDiscreto = (el, op, txt, al = false) => _popUi.aplicarIndicadorDiscreto && _popUi.aplicarIndicadorDiscreto(el, op, txt, al);
    const inicializarGruposColapsaveisPopup = () => _popUi.inicializarGruposColapsaveisPopup && _popUi.inicializarGruposColapsaveisPopup();
    const atualizarIconeBotaoBarraAutomatePopup = (vis = true) => _popUi.atualizarIconeBotaoBarraAutomatePopup && _popUi.atualizarIconeBotaoBarraAutomatePopup(btnRestaurarBarraAutomatePopup, vis);
    const renderizarSeletorPerfisPopup = (lista, ativo) => _popUi.renderizarSeletorPerfisPopup && _popUi.renderizarSeletorPerfisPopup(selectPerfilPopup, lista, ativo);

    let cacheSchemaAutomatePopup = null;

    function abrirStudioAutomateNovaAba(opcoes = {}) {
        const qs = new URLSearchParams();
        if (urlAbaAtual) qs.set('url', urlAbaAtual);
        if (hostnameAbaAtual) qs.set('host', hostnameAbaAtual);
        if (opcoes.contextoId) qs.set('ctx', opcoes.contextoId);
        if (opcoes.novoContexto) qs.set('novoContexto', '1');
        const sufixo = qs.toString() ? ('?' + qs.toString()) : '';
        const urlAlvo = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
            ? chrome.runtime.getURL('src/mod-automate/automate-studio.html' + sufixo)
            : ('../mod-automate/automate-studio.html' + sufixo);
        if (typeof chrome !== 'undefined' && chrome.tabs && typeof chrome.tabs.create === 'function') {
            chrome.tabs.create({ url: urlAlvo, active: true });
        } else {
            window.open(urlAlvo, '_blank');
        }
        window.close();
    }

    async function resolverContextosFallbackStoragePopup(urlAlvo) {
        if (!urlAlvo || /^(?:chrome|edge|about|devtools|chrome-extension):/i.test(urlAlvo)) return [];
        try {
            if (!cacheSchemaAutomatePopup) {
                try {
                    const extrairContextosLeveMd = (textoMd) => {
                        const saida = [];
                        const linhas = String(textoMd || '').replace(/\r\n?/g, '\n').split('\n');
                        let atual = null;
                        let emCabecalho = false;
                        for (let i = 0; i < linhas.length; i++) {
                            const ln = linhas[i].trim();
                            const mCtx = ln.match(/^#\s+Contexto:\s*([^\s\-]+)\s*(?:-\s*(.+))?$/i);
                            if (mCtx) {
                                atual = { id: mCtx[1].trim(), nome: (mCtx[2] || mCtx[1]).trim(), habilitado: true, urlsBase: [], dominiosAutoAtivacao: [], escopoExecucao: 'global_browser', modoPartida: 'manual_guia', permitirExecucoesParalelas: false, temTelaConfiguracao: false };
                                emCabecalho = true;
                                saida.push(atual);
                                continue;
                            }
                            if (!atual) continue;
                            if (/^###\s+Tela:/i.test(ln)) { atual.temTelaConfiguracao = true; continue; }
                            if (/^##\s+/.test(ln)) {
                                emCabecalho = false;
                                if (/parametros\s+de\s+inicializa|parâmetros\s+de\s+inicializa/i.test(ln)) atual.temTelaConfiguracao = true;
                                continue;
                            }
                            const mProp = ln.match(/^-\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/);
                            if (!mProp) continue;
                            const k = mProp[1].trim();
                            const v = mProp[2].trim();
                            if (k === 'dialogoInicialId' && v && v !== '-') { atual.temTelaConfiguracao = true; continue; }
                            if (!emCabecalho) continue;
                            if (k === 'habilitado') atual.habilitado = v.toLowerCase() !== 'false';
                            else if (k === 'urlsBase') atual.urlsBase = v.split('|').map((s) => s.trim()).filter(Boolean);
                            else if (k === 'dominiosAutoAtivacao') atual.dominiosAutoAtivacao = v.split('|').map((s) => s.trim()).filter(Boolean);
                            else if (k === 'escopoExecucao') atual.escopoExecucao = v;
                            else if (k === 'modoPartida') atual.modoPartida = v;
                            else if (k === 'permitirExecucoesParalelas') atual.permitirExecucoesParalelas = v.toLowerCase() === 'true';
                            else if (k === 'sempreAtivo') atual.sempreAtivo = v.toLowerCase() === 'true';
                        }
                        return saida;
                    };
                    const rPacs = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function')
                        ? await new Promise((res) => chrome.runtime.sendMessage({ acao: 'OBTER_PACOTES_MODULO', modulo: 'mod-automate' }, (x) => res(chrome.runtime.lastError ? null : x)))
                        : null;
                    const ctxsPac = [];
                    const vistos = new Set();
                    const addCtx = (cOrig) => {
                        if (!cOrig || !cOrig.id) return;
                        let c = cOrig;
                        let idFinal = String(c.id);
                        if (vistos.has(idFinal)) {
                            let nDup = 2;
                            while (vistos.has(idFinal + '_' + nDup)) nDup++;
                            idFinal = idFinal + '_' + nDup;
                            c = Object.assign({}, c, { id: idFinal, nome: String(c.nome || c.id).trim() + ' (' + nDup + ')' });
                        }
                        vistos.add(idFinal);
                        ctxsPac.push(c);
                    };
                    if (rPacs && rPacs.ok && Array.isArray(rPacs.itens)) {
                        rPacs.itens.forEach((it) => {
                            if (it && it.tipo === 'md' && it.texto) extrairContextosLeveMd(it.texto).forEach(addCtx);
                            else if (it && it.tipo === 'json' && it.dados && Array.isArray(it.dados.contextos)) it.dados.contextos.forEach(addCtx);
                        });
                    }
                    cacheSchemaAutomatePopup = { contextos: ctxsPac };
                } catch (_) {
                    cacheSchemaAutomatePopup = { contextos: [] };
                }
            }
            const loc = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local)
                ? await chrome.storage.local.get(['jusgovAutomateContextosUsuario', 'jusgovAutomateContextosExcluidos', 'jusgovAutomateContextosOcultos'])
                : {};
            const excluidos = new Set([].concat(loc && loc.jusgovAutomateContextosExcluidos || [], loc && loc.jusgovAutomateContextosOcultos || []));
            const mapa = new Map();
            const base = (Array.isArray(cacheSchemaAutomatePopup && cacheSchemaAutomatePopup.contextos) ? cacheSchemaAutomatePopup.contextos : []).filter((c) => c && !excluidos.has(c.id));
            const usr = (Array.isArray(loc && loc.jusgovAutomateContextosUsuario) ? loc.jusgovAutomateContextosUsuario : []).filter((c) => c && !excluidos.has(c.id));
            base.forEach((c) => { if (c && c.id) mapa.set(c.id, Object.assign({}, c)); });
            usr.forEach((cu) => { if (cu && cu.id) mapa.set(cu.id, Object.assign({}, mapa.get(cu.id) || {}, cu)); });

            const urlL = urlAlvo.toLowerCase();
            const encontrados = [];
            mapa.forEach((ctx) => {
                if (!ctx || ctx.id === 'navegador_geral' || ctx.habilitado === false) return;
                const bases = Array.isArray(ctx.urlsBase) ? ctx.urlsBase : [];
                const doms = Array.isArray(ctx.dominiosAutoAtivacao) ? ctx.dominiosAutoAtivacao : [];
                const bateBase = bases.some((b) => {
                    const bl = String(b || '').trim().replace(/\/+$/, '').toLowerCase();
                    return bl && urlL.startsWith(bl);
                });
                const bateDom = doms.some((d) => {
                    const dl = String(d || '').trim().toLowerCase().replace(/^\*:\/\//, '').replace(/\*/g, '');
                    return dl && urlL.includes(dl);
                });
                if (bateBase || bateDom) {
                    const nomeCurto = String(ctx.nomeCurto || String(ctx.nome || ctx.id).split(/[\u2014\-\u2013(]/)[0] || ctx.id).trim().slice(0, 22);
                    const telasC = (ctx.telasDialogo && typeof ctx.telasDialogo === 'object') ? ctx.telasDialogo : {};
                    const pInitC = (ctx.parametrosInicializacao && typeof ctx.parametrosInicializacao === 'object') ? ctx.parametrosInicializacao : {};
                    const temCfgC = Boolean(
                        ctx.temTelaConfiguracao ||
                        ctx.id === 'pje_trf1_1g' ||
                        Object.keys(telasC).length > 0 ||
                        Boolean(pInitC.dialogoInicialId) ||
                        (pInitC.variaveisIniciais && Object.keys(pInitC.variaveisIniciais).length > 0)
                    );
                    encontrados.push({
                        id: ctx.id,
                        nome: ctx.nome || ctx.id,
                        nomeCurto,
                        escopoExecucao: ctx.escopoExecucao || 'global_browser',
                        modoPartida: ctx.modoPartida || 'manual_guia',
                        temTelaConfiguracao: temCfgC,
                        ativo: false,
                        pausado: false,
                        ciclos: 0,
                        inicioTs: 0,
                        guiasFilhasQtd: 0,
                        guiasFilhasResumos: []
                    });
                }
            });
            return encontrados;
        } catch (_) {
            return [];
        }
    }

    function formatarDuracaoCurtaPopup(inicioTs) {
        if (!inicioTs || inicioTs <= 0) return '00:00';
        const seg = Math.max(0, Math.floor((Date.now() - Number(inicioTs)) / 1000));
        const m = String(Math.floor(seg / 60)).padStart(2, '0');
        const s = String(seg % 60).padStart(2, '0');
        return `${m}:${s}`;
    }

    function renderizarPainelContextosAutomatePopup(painel) {
        if (!listaContextosAutomatePopup) return;
        while (listaContextosAutomatePopup.firstChild) {
            listaContextosAutomatePopup.removeChild(listaContextosAutomatePopup.firstChild);
        }
        const contextos = (painel && Array.isArray(painel.contextos)) ? painel.contextos : [];
        const temCtx = contextos.length > 0;
        if (temCtx) listaContextosAutomatePopup.style.display = 'flex';
        const automateAtivo = Boolean(checkAutomatePje && checkAutomatePje.checked);

        if (containerAutomatePje && automateAtivo && temCtx && containerAutomatePje.dataset.usuarioFechou !== '1') {
            containerAutomatePje.classList.remove('colapsado');
            containerAutomatePje.dataset.fixado = '1';
            const cabAuto = containerAutomatePje.querySelector('.grupo-cabecalho');
            if (cabAuto) cabAuto.setAttribute('aria-expanded', 'true');
        }

        if (btnRestaurarBarraAutomatePopup) {
            btnRestaurarBarraAutomatePopup.style.display = temCtx ? 'inline-flex' : 'none';
            if (temCtx) {
                atualizarIconeBotaoBarraAutomatePopup(Boolean(painel && painel.barraVisivel));
                if (painel && painel.executandoAlgum) {
                    btnRestaurarBarraAutomatePopup.title = 'Fechar micro-barra / bolinha (interrompe a automação em andamento)';
                }
            }
        }

        if (subtituloAutomatePopup) {
            if (!hostnameAbaAtual) {
                subtituloAutomatePopup.textContent = 'Página interna do navegador.';
            } else if (!temCtx) {
                subtituloAutomatePopup.textContent = `Sem contextos para ${hostnameAbaAtual}.`;
            } else {
                const ativosQtd = contextos.filter((c) => c.ativo).length;
                subtituloAutomatePopup.textContent = ativosQtd > 0
                    ? `${ativosQtd}/${contextos.length} contexto(s) em execução nesta página`
                    : `${contextos.length} contexto(s) disponível(is) para esta página`;
            }
        }

        if (!temCtx) {
            const boxVazio = document.createElement('div');
            boxVazio.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-radius:6px;background:var(--fundo-subcartao);border:1px solid var(--borda-padrao);font-size:10.5px;color:var(--texto-secundario);';
            const spanMsg = document.createElement('span');
            spanMsg.textContent = hostnameAbaAtual ? `Nenhum contexto p/ ${hostnameAbaAtual}` : 'Página sem domínio web';
            boxVazio.appendChild(spanMsg);
            if (hostnameAbaAtual) {
                const btnCriar = document.createElement('button');
                btnCriar.type = 'button';
                btnCriar.className = 'btn-modo modo-url ativo';
                btnCriar.style.cssText = 'padding:3px 7px;font-size:10px;white-space:nowrap;flex:0 0 auto;';
                btnCriar.textContent = '✨ + Novo Contexto';
                btnCriar.title = `Criar novo contexto já preenchido com ${urlAbaAtual || hostnameAbaAtual}`;
                btnCriar.addEventListener('click', () => abrirStudioAutomateNovaAba({ novoContexto: true }));
                boxVazio.appendChild(btnCriar);
            }
            listaContextosAutomatePopup.appendChild(boxVazio);
            return;
        }

        contextos.forEach((ctx) => {
            const card = document.createElement('div');
            card.style.cssText = 'display:flex;flex-direction:column;gap:4px;padding:5px 7px;border-radius:6px;background:' + (ctx.ativo ? 'var(--verde-fundo)' : 'var(--fundo-subcartao)') + ';border:1px solid ' + (ctx.ativo ? 'var(--verde-ativo)' : 'var(--borda-padrao)') + ';color:var(--texto-principal);';

            const linhaTopo = document.createElement('div');
            linhaTopo.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:5px;';

            const lblNome = document.createElement('strong');
            lblNome.style.cssText = 'font-size:10.5px;font-weight:400;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.2px;color:var(--texto-principal);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;';
            lblNome.textContent = (ctx.ativo ? (ctx.pausado ? '⏸ ' : '● ') : '🏛️ ') + (ctx.nomeCurto || ctx.nome || ctx.id);
            lblNome.title = ctx.nome || ctx.id;
            linhaTopo.appendChild(lblNome);

            const grpBtns = document.createElement('div');
            grpBtns.style.cssText = 'display:inline-flex;align-items:center;gap:3px;flex-shrink:0;';

            if (ctx.ativo) {
                const btnPausar = document.createElement('button');
                btnPausar.type = 'button';
                btnPausar.className = 'btn-modo ativo';
                btnPausar.style.cssText = 'padding:2px 6px;font-size:10px;background:' + (ctx.pausado ? '#0d9488' : '#d97706') + ';border-color:transparent;color:#fff;';
                btnPausar.textContent = ctx.pausado ? '▶ Retomar' : '⏸ Pausar';
                btnPausar.addEventListener('click', () => {
                    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                        const tId = (tabs && tabs[0] && tabs[0].id) ? tabs[0].id : 0;
                        chrome.runtime.sendMessage({ acao: 'AUTOMATE_PAUSAR_SESSAO', contextoId: ctx.id, tabId: tId }, () => {
                            if (chrome.runtime) void chrome.runtime.lastError;
                            setTimeout(consultarEstadoBarraAutomateAbaAtiva, 150);
                        });
                    });
                });
                grpBtns.appendChild(btnPausar);

                const btnPararCtx = document.createElement('button');
                btnPararCtx.type = 'button';
                btnPararCtx.className = 'btn-modo perigo ativo';
                btnPararCtx.style.cssText = 'padding:2px 6px;font-size:10px;';
                btnPararCtx.textContent = '■ Parar';
                btnPararCtx.addEventListener('click', () => {
                    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                        const tId = (tabs && tabs[0] && tabs[0].id) ? tabs[0].id : 0;
                        chrome.runtime.sendMessage({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: ctx.id, tabId: tId }, () => {
                            if (chrome.runtime) void chrome.runtime.lastError;
                            setTimeout(consultarEstadoBarraAutomateAbaAtiva, 150);
                        });
                    });
                });
                grpBtns.appendChild(btnPararCtx);
            } else if (!ctx.ehSubtelaFilhaPassiva) {
                const escopoCtx = ctx.escopoExecucao === 'guia_mestre' ? 'guia_mestre' : 'global_browser';
                const btnPlayCtx = document.createElement('button');
                btnPlayCtx.type = 'button';
                btnPlayCtx.className = 'btn-modo ativo';
                btnPlayCtx.style.cssText = 'padding:2px 6px;font-size:9.5px;';
                btnPlayCtx.textContent = '▶ Iniciar';
                btnPlayCtx.title = escopoCtx === 'guia_mestre'
                    ? `Iniciar "${ctx.nome}" nesta Guia Mestre (e filhas dela)`
                    : `Iniciar "${ctx.nome}" em todas as guias`;
                btnPlayCtx.addEventListener('click', () => {
                    enviarMensagemAutomateDiretaPopup({ acao: 'AUTOMATE_PLAY_CONTEXTO', contextoId: ctx.id, escopoExecucao: escopoCtx }, () => window.close());
                });
                grpBtns.appendChild(btnPlayCtx);
            } else {
                const badgeFilha = document.createElement('span');
                badgeFilha.style.cssText = 'font-size:9.5px;color:var(--azul-claro-texto);font-weight:700;';
                badgeFilha.textContent = 'Guia Filha';
                grpBtns.appendChild(badgeFilha);
            }

            if (!ctx.ehSubtelaFilhaPassiva && ctx.temTelaConfiguracao) {
                const btnCfgCtx = document.createElement('button');
                btnCfgCtx.type = 'button';
                btnCfgCtx.className = 'btn-modo modo-url ativo';
                btnCfgCtx.style.cssText = 'padding:2px 5px;font-size:10px;';
                btnCfgCtx.textContent = '⚙';
                btnCfgCtx.title = `Configurar parâmetros iniciais de "${ctx.nome}"`;
                btnCfgCtx.addEventListener('click', () => {
                    enviarMensagemAutomateDiretaPopup({ acao: 'AUTOMATE_ABRIR_CFG', contextoId: ctx.id }, () => window.close());
                });
                grpBtns.appendChild(btnCfgCtx);
            }

            const btnEditCtx = document.createElement('button');
            btnEditCtx.type = 'button';
            btnEditCtx.className = 'btn-modo';
            btnEditCtx.style.cssText = 'padding:2px 5px;font-size:10px;';
            btnEditCtx.textContent = '🧩';
            btnEditCtx.title = `Editar contexto "${ctx.nome}" no Studio Ampliado`;
            btnEditCtx.addEventListener('click', () => abrirStudioAutomateNovaAba({ contextoId: ctx.id }));
            grpBtns.appendChild(btnEditCtx);

            linhaTopo.appendChild(grpBtns);
            card.appendChild(linhaTopo);

            const linhaBadgesModo = document.createElement('div');
            linhaBadgesModo.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;font-size:9px;color:var(--texto-secundario);';
            const spEscopo = document.createElement('span');
            spEscopo.style.cssText = 'padding:1px 5px;border-radius:4px;background:var(--azul-claro);color:var(--azul-claro-texto);font-weight:700;';
            spEscopo.textContent = ctx.escopoExecucao === 'guia_mestre' ? '📑 Guia atual e filhas' : '🌐 Todas as guias';
            const spPartida = document.createElement('span');
            spPartida.style.cssText = 'padding:1px 5px;border-radius:4px;background:var(--amarelo-fundo);color:var(--amarelo-texto);font-weight:600;';
            spPartida.textContent = ctx.modoPartida === 'auto_url' ? '⚡ Auto URL' : '✋ Manual (Guia+Filhas)';
            linhaBadgesModo.appendChild(spEscopo);
            linhaBadgesModo.appendChild(spPartida);
            if (ctx.papelGuia === 'filha' && ctx.tabMestreId) {
                const spPapel = document.createElement('span');
                spPapel.style.cssText = 'padding:1px 5px;border-radius:4px;background:var(--azul-claro);color:var(--azul-claro-texto);font-weight:700;cursor:pointer;';
                spPapel.textContent = `↳ Filha de #${ctx.tabMestreId} (Nível ${ctx.profundidadeFilha || 1})`;
                spPapel.title = 'Clique para focar a Guia Mestre (Pai)';
                spPapel.addEventListener('click', () => {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_FOCAR_TAB_E_CONSOLE', tabId: ctx.tabMestreId, abrirConsole: false }, () => window.close());
                });
                linhaBadgesModo.appendChild(spPapel);
            } else if (ctx.ativo && ctx.papelGuia === 'mestre') {
                const spMestre = document.createElement('span');
                spMestre.style.cssText = 'padding:1px 5px;border-radius:4px;background:var(--verde-fundo);color:var(--verde-texto);font-weight:700;';
                spMestre.textContent = `👑 Guia Mestre (${ctx.guiasFilhasQtd || 0} filha(s))`;
                linhaBadgesModo.appendChild(spMestre);
            }
            card.appendChild(linhaBadgesModo);

            if (ctx.ativo) {
                const stats = document.createElement('div');
                stats.title = 'Clique para abrir o painel de execução nesta página';
                stats.style.cssText = 'font-size:9.5px;color:var(--verde-texto);display:flex;flex-direction:column;gap:2px;border-top:1px dashed var(--borda-padrao);padding-top:3px;cursor:pointer;';
                stats.addEventListener('click', () => {
                    enviarMensagemAutomateDiretaPopup({ acao: 'AUTOMATE_ABRIR_CONSOLE' }, () => window.close());
                });
                const l1 = document.createElement('div');
                l1.textContent = `⏱ ${formatarDuracaoCurtaPopup(ctx.inicioTs)} · 📊 ${ctx.ciclos || 0} exec. · 🗂️ ${ctx.guiasFilhasQtd || 0} guia(s) filha(s)`;
                stats.appendChild(l1);
                if (ctx.ultimoAlvo || ctx.ultimoSubstatus) {
                    const l2 = document.createElement('div');
                    l2.style.cssText = 'color:var(--texto-secundario);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    l2.textContent = '↳ ' + [ctx.ultimoAlvo, ctx.ultimoSubstatus].filter(Boolean).join(' · ');
                    stats.appendChild(l2);
                }
                if (Array.isArray(ctx.arvoreFilhas) && ctx.arvoreFilhas.length > 0) {
                    const boxFilhas = document.createElement('div');
                    boxFilhas.style.cssText = 'display:flex;flex-direction:column;gap:2px;margin-top:2px;';
                    ctx.arvoreFilhas.slice(0, 6).forEach((fItem) => {
                        const rowF = document.createElement('div');
                        rowF.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:4px;color:var(--azul-claro-texto);padding-left:' + Math.min(18, (fItem.profundidade || 1) * 6) + 'px;';
                        const lkF = document.createElement('span');
                        lkF.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;flex:1;';
                        lkF.textContent = `↳ [N${fItem.profundidade || 1}] #${fItem.tabId} ${fItem.titulo || ''}`;
                        lkF.title = 'Clique para focar esta guia filha/neta';
                        lkF.addEventListener('click', (evF) => {
                            evF.stopPropagation();
                            chrome.tabs.update(fItem.tabId, { active: true }, () => window.close());
                        });
                        const bxF = document.createElement('button');
                        bxF.type = 'button';
                        bxF.textContent = '×';
                        bxF.title = 'Fechar esta guia filha';
                        bxF.style.cssText = 'border:none;background:transparent;color:var(--vermelho-texto);font-weight:700;cursor:pointer;padding:0 3px;font-size:11px;';
                        bxF.addEventListener('click', (evX) => {
                            evX.stopPropagation();
                            chrome.tabs.remove(fItem.tabId, () => setTimeout(consultarEstadoBarraAutomateAbaAtiva, 120));
                        });
                        rowF.appendChild(lkF);
                        rowF.appendChild(bxF);
                        boxFilhas.appendChild(rowF);
                    });
                    stats.appendChild(boxFilhas);
                } else if (Array.isArray(ctx.guiasFilhasResumos) && ctx.guiasFilhasResumos.length > 0) {
                    const l3 = document.createElement('div');
                    l3.style.cssText = 'color:var(--azul-claro-texto);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    l3.textContent = 'Em aguardo: ' + ctx.guiasFilhasResumos.join(', ');
                    stats.appendChild(l3);
                }
                card.appendChild(stats);
            }

            listaContextosAutomatePopup.appendChild(card);
        });

        // Runtime Global Multi-Tab Mae: exibe outras guias mae rodando em paralelo no navegador
        const globaisOutras = (painel && Array.isArray(painel.tarefasGlobaisOutras)) ? painel.tarefasGlobaisOutras : [];
        if (globaisOutras.length > 0) {
            const sepG = document.createElement('div');
            sepG.style.cssText = 'margin-top:4px;font-size:9.5px;font-weight:700;color:var(--azul-claro-texto);';
            sepG.textContent = `🌐 Outras Guias Mãe em Execução (${globaisOutras.length}) - clique p/ abrir console:`;
            listaContextosAutomatePopup.appendChild(sepG);
            globaisOutras.forEach((tg) => {
                const cg = document.createElement('div');
                cg.style.cssText = 'padding:4px 6px;border-radius:5px;background:var(--fundo-subcartao);border:1px solid var(--azul-primario);font-size:9.5px;color:var(--texto-principal);cursor:pointer;display:flex;flex-direction:column;gap:2px;';
                cg.title = 'Clique para ir para esta guia e abrir o painel de execução';
                cg.addEventListener('click', () => {
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_FOCAR_TAB_E_CONSOLE', tabId: tg.tabOrigemId, windowId: tg.windowId, abrirConsole: true }, () => window.close());
                });
                const rowTopG = document.createElement('div');
                rowTopG.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:4px;';
                const topG = document.createElement('span');
                topG.style.cssText = 'font-weight:400;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.2px;';
                const tagEsc = tg.escopoExecucao === 'guia_mestre' ? `👑 Guia #${tg.tabOrigemId}` : '🌐 Global';
                topG.textContent = `${tg.estado === 'pausada' ? '⏸' : '●'} ${tg.contextoId} [${tagEsc}] · ${tg.modo || 'Ativo'} · ⏱ ${formatarDuracaoCurtaPopup(tg.inicioTs)}`;
                const btnStopRem = document.createElement('button');
                btnStopRem.type = 'button';
                btnStopRem.textContent = '■';
                btnStopRem.title = 'Encerrar esta sessão Mestre e suas filhas';
                btnStopRem.style.cssText = 'border:none;background:#dc2626;color:#fff;border-radius:4px;padding:1px 5px;font-size:9px;cursor:pointer;';
                btnStopRem.addEventListener('click', (evS) => {
                    evS.stopPropagation();
                    chrome.runtime.sendMessage({ acao: 'AUTOMATE_ENCERRAR_SESSAO', contextoId: tg.contextoId, tabId: tg.tabOrigemId }, () => setTimeout(consultarEstadoBarraAutomateAbaAtiva, 150));
                });
                rowTopG.appendChild(topG);
                rowTopG.appendChild(btnStopRem);
                cg.appendChild(rowTopG);
                if (Array.isArray(tg.guiasFilhas) && tg.guiasFilhas.length > 0) {
                    const lf = document.createElement('div');
                    lf.style.cssText = 'color:var(--azul-claro-texto);padding-left:8px;';
                    lf.textContent = '↳ Filhas (' + tg.guiasFilhas.length + '): ' + tg.guiasFilhas.map((f) => f.titulo).join(', ');
                    cg.appendChild(lf);
                }
                listaContextosAutomatePopup.appendChild(cg);
            });
        }
    }

    function enviarMensagemAutomateDiretaPopup(payloadMsg, cb = null) {
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const tabId = tabs && tabs[0] && tabs[0].id;
            if (!tabId) return;
            chrome.tabs.sendMessage(tabId, payloadMsg, (resp) => {
                if (chrome.runtime && chrome.runtime.lastError && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_GARANTIR_INJECAO_ABA',
                        tabId,
                        ativo: true,
                        restaurarBarra: payloadMsg.acao === 'AUTOMATE_PLAY_CONTEXTO',
                        expandirBarra: false
                    }, () => {
                        chrome.tabs.sendMessage(tabId, payloadMsg, (r2) => { if (typeof cb === 'function') cb(r2); });
                    });
                    return;
                }
                if (typeof cb === 'function') cb(resp);
            });
        });
    }

    function consultarEstadoBarraAutomateAbaAtiva() {
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const aba = tabs && tabs[0];
            const tabId = aba && aba.id;
            const urlAba = (aba && (aba.url || aba.pendingUrl)) || urlAbaAtual;
            if (!tabId) {
                renderizarPainelContextosAutomatePopup({ contextos: [], barraVisivel: false });
                return;
            }
            const buscarGlobais = () => new Promise((resG) => {
                if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) { resG([]); return; }
                chrome.runtime.sendMessage({ acao: 'AUTOMATE_TAREFA_GLOBAL_LISTAR' }, (rg) => {
                    resG((!chrome.runtime.lastError && rg && Array.isArray(rg.tarefas)) ? rg.tarefas : []);
                });
            });
            chrome.tabs.sendMessage(tabId, { acao: 'AUTOMATE_OBTER_PAINEL_PAGINA' }, async (resp) => {
                const todasGlobais = await buscarGlobais();
                const outrasGlobais = todasGlobais.filter((t) => t && Number(t.tabOrigemId) !== Number(tabId));
                const painelFinal = ((chrome.runtime && chrome.runtime.lastError) || !resp || !resp.ok)
                    ? { contextos: await resolverContextosFallbackStoragePopup(urlAba), barraVisivel: false, executandoAlgum: false }
                    : resp;
                painelFinal.tarefasGlobaisOutras = outrasGlobais;
                const algumRodandoGlobal = Boolean(painelFinal.executandoAlgum) || todasGlobais.length > 0;
                if (algumRodandoGlobal && containerAutomatePje) {
                    containerAutomatePje.classList.remove('colapsado');
                    containerAutomatePje.dataset.fixado = '1';
                    const cabA = containerAutomatePje.querySelector('.grupo-cabecalho');
                    if (cabA) cabA.setAttribute('aria-expanded', 'true');
                }
                renderizarPainelContextosAutomatePopup(painelFinal);
            });
        });
    }

    function atualizarVisibilidadeAutomatePopup(ativo, expandirAgora = false) {
        const ehOperacional = Boolean(ativo);
        if (checkAutomatePje) checkAutomatePje.checked = ehOperacional;
        if (barraAcoesAutomatePopup) {
            barraAcoesAutomatePopup.style.display = ehOperacional ? 'flex' : 'none';
        }
        if (ehOperacional) {
            consultarEstadoBarraAutomateAbaAtiva();
        }
        if (containerAutomatePje) {
            containerAutomatePje.style.display = ehOperacional ? 'flex' : 'none';
            if (ehOperacional && expandirAgora) {
                containerAutomatePje.classList.remove('colapsado');
                containerAutomatePje.dataset.fixado = '1';
                const cabAuto = containerAutomatePje.querySelector('.grupo-cabecalho');
                if (cabAuto) cabAuto.setAttribute('aria-expanded', 'true');
            } else if (!ehOperacional) {
                containerAutomatePje.classList.add('colapsado');
                containerAutomatePje.dataset.fixado = '0';
            }
        }
        if (grupoInativosPopup) {
            grupoInativosPopup.style.display = ehOperacional ? 'none' : 'inline-flex';
        }
        if (btnIconeAutomateDesativado) {
            btnIconeAutomateDesativado.style.display = ehOperacional ? 'none' : 'inline-flex';
        }
        aplicarIndicadorDiscreto(iconeStatusAutomate, ehOperacional, ehOperacional ? 'Operacional' : 'Inoperacional');
    }

    /*
     * FUNCAO: atualizarInterfaceModo
     * OBJETIVO DE RECONSTRUCAO: Destacar o botao correspondente ao modo ativo,
     * atualizar o badge com <br> e ajustar as cores do icone SVG inline com
     * verificacoes defensivas em cada no DOM.
     */
    function atualizarInterfaceModo(modoAtivo) {
        modoOperacionalAtual = modoAtivo;

        /* Passo 2.1: Limpar classes ativas dos 3 botoes com checagem de nulidade */
        if (btnModoGlobal) btnModoGlobal.classList.remove('ativo');
        if (btnModoUrl) btnModoUrl.classList.remove('ativo');
        if (btnModoDesligado) btnModoDesligado.classList.remove('ativo');

        /* Exibir barra de site em Lista de Sites (Permitidos) e Todos os Sites (Excecoes); ocultar apenas em Desligado */
        if (barraDominioAtual) {
            barraDominioAtual.style.display = (modoAtivo === 'url' || modoAtivo === 'global') ? 'flex' : 'none';
        }

        /* Passo 2.2: Aplicar destaque visual, rotulo descritivo e cores do SVG via DOM seguro */
        const preencherBadgeDuasLinhas = (linha1, linha2) => {
            badgeStatusGeral.textContent = '';
            badgeStatusGeral.appendChild(document.createTextNode(linha1));
            badgeStatusGeral.appendChild(document.createElement('br'));
            badgeStatusGeral.appendChild(document.createTextNode(linha2));
        };

        if (modoAtivo === 'global') {
            if (btnModoGlobal) btnModoGlobal.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Todos os Sites';
            if (badgeStatusGeral) {
                preencherBadgeDuasLinhas('Ativo', '(Global)');
                badgeStatusGeral.classList.remove('inativo', 'lista');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#10b981');
                iconeBg.setAttribute('stroke', '#059669');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#fef08a');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, true, 'Operacional (Todos os Sites)');
        } else if (modoAtivo === 'url') {
            if (btnModoUrl) btnModoUrl.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Lista de Sites';
            if (badgeStatusGeral) {
                preencherBadgeDuasLinhas('Ativo', '(Lista)');
                badgeStatusGeral.classList.remove('inativo');
                badgeStatusGeral.classList.add('lista');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#1a73e8');
                iconeBg.setAttribute('stroke', '#1557b0');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#fbbc04');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, true, 'Operacional (Lista de Sites)');
        } else {
            if (btnModoDesligado) btnModoDesligado.classList.add('ativo');
            if (labelModoAtual) labelModoAtual.textContent = 'Desligado';
            if (badgeStatusGeral) {
                badgeStatusGeral.textContent = 'Pausado';
                badgeStatusGeral.classList.remove('lista');
                badgeStatusGeral.classList.add('inativo');
            }
            if (iconeBg) {
                iconeBg.setAttribute('fill', '#64748b');
                iconeBg.setAttribute('stroke', '#475569');
            }
            if (iconeRaio) {
                iconeRaio.setAttribute('fill', '#cbd5e1');
            }
            aplicarIndicadorDiscreto(iconeStatusMotorCopia, false, 'Inoperacional (Desligado)', true);
        }
    }

    /*
     * FUNCAO: atualizarBotaoDominioAba
     * OBJETIVO DE RECONSTRUCAO: Indicar se o dominio da aba atual ja consta na
     * lista urlsTurbo e permitir adiciona-lo ou remove-lo rapidamente. Exibe a
     * opcao PJe Turbo apenas se o site pertencer a rede Jus/PJe.
     */
    function atualizarBotaoDominioAba() {
        /* Passo 2.4: Verificar se o hostname da aba atual e valido e se consta em cacheUrlsTurbo */
        if (!hostnameAbaAtual) {
            if (infoDominioAba) {
                infoDominioAba.textContent = 'Site: ';
                const forteIndisp = document.createElement('strong');
                forteIndisp.textContent = 'Indisponível';
                infoDominioAba.appendChild(forteIndisp);
            }
            if (btnAlternarDominioAba) btnAlternarDominioAba.disabled = true;
            if (containerAmpuletas) containerAmpuletas.style.display = 'none';
            atualizarVisibilidadeAutomatePopup(Boolean(checkAutomatePje && checkAutomatePje.checked), false);
            return;
        }

        if (btnAlternarDominioAba) btnAlternarDominioAba.disabled = false;
        if (infoDominioAba) {
            infoDominioAba.textContent = 'Site: ';
            const forte = document.createElement('strong');
            forte.textContent = hostnameAbaAtual;
            infoDominioAba.appendChild(forte);
        }
        if (barraDominioAtual) {
            barraDominioAtual.style.display = (modoOperacionalAtual === 'url' || modoOperacionalAtual === 'global') ? 'flex' : 'none';
        }

        /* Passo 2.5: Exibicao e controle individual de Estilos e Temas Personalizados compativeis com a aba */
        atualizarCartaoEstilosTemasPopup(urlAbaAtual);
        atualizarVisibilidadeAutomatePopup(Boolean(checkAutomatePje && checkAutomatePje.checked), false);

        const listaAtiva = (modoOperacionalAtual === 'global') ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        const jaEstaNaLista = listaAtiva.some(u => {
            if (!u || u === '<all_urls>') return false;
            return u.toLowerCase().includes(hostnameAbaAtual.toLowerCase());
        });

        if (btnAlternarDominioAba) {
            if (modoOperacionalAtual === 'global') {
                btnAlternarDominioAba.textContent = jaEstaNaLista ? '- Remover Exceção' : '+ Adicionar Exceção';
            } else {
                btnAlternarDominioAba.textContent = jaEstaNaLista ? '- Remover da Lista' : '+ Incluir na Lista';
            }
        }
        renderizarSubOrigensPopup();
    }

    function renderizarSubOrigensPopup() {
        const box = document.getElementById('barraSubOrigensAba');
        if (!box) return;
        const mostrar = Boolean(hostnameAbaAtual && (modoOperacionalAtual === 'url' || modoOperacionalAtual === 'global') && Array.isArray(cacheSubOrigensAba) && cacheSubOrigensAba.length > 0);
        if (!mostrar) {
            box.style.display = 'none';
            box.replaceChildren();
            return;
        }
        const ehModoGlobal = (modoOperacionalAtual === 'global');
        const listaAtiva = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        box.replaceChildren();
        const rot = document.createElement('span');
        rot.className = 'barra-suborigens-rotulo';
        rot.textContent = 'Outros endereços:';
        box.appendChild(rot);
        cacheSubOrigensAba.slice(0, 8).forEach((item) => {
            const host = String(item && item.hostname || '').trim();
            if (!host) return;
            const hostLow = host.toLowerCase();
            const naLista = listaAtiva.some((u) => u && u !== '<all_urls>' && u.toLowerCase().includes(hostLow));
            const ehFrame = Array.isArray(item.fontes) && item.fontes.includes('sub_frame');
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'chip-suborigem-popup' + (naLista ? ' na-lista' : '');
            const prefRedir = item.redirecionado ? '↪ ' : '';
            chip.textContent = (naLista ? '✓ ' : '+ ') + prefRedir + host;
            chip.title = (ehFrame ? 'Quadro incorporado nesta página' : (item.redirecionado ? 'Redirecionamento detectado nesta página' : 'Endereço acessado por esta página'))
                + ' (' + (item.count || 1) + ')'
                + (item.ip ? ('\nIP: ' + item.ip) : '')
                + '\n'
                + (ehModoGlobal
                    ? (naLista ? 'Clique para remover das exceções' : 'Clique para adicionar como exceção')
                    : (naLista ? 'Clique para remover da lista de sites' : 'Clique para incluir na lista de sites'));
            chip.addEventListener('click', () => {
                const alvoLista = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
                const idx = alvoLista.findIndex((u) => u && u !== '<all_urls>' && u.toLowerCase().includes(hostLow));
                if (idx !== -1) alvoLista.splice(idx, 1);
                else alvoLista.push(`*://${host}/*`);
                const patch = ehModoGlobal ? { urlsTurboExcecoes: cacheUrlsTurboExcecoes } : { urlsTurbo: cacheUrlsTurbo };
                salvarPreferenciaPopupDiferida(patch, () => { atualizarBotaoDominioAba(); });
            });
            box.appendChild(chip);
        });
        if (!capturaRedeOrigensAtiva && typeof chrome !== 'undefined' && chrome.permissions && typeof chrome.permissions.request === 'function') {
            const btnIp = document.createElement('button');
            btnIp.type = 'button';
            btnIp.className = 'chip-suborigem-popup';
            btnIp.textContent = '+ IP';
            btnIp.title = 'Ativar captura opcional de IP e redirecionamentos (solicita permissão adicional do navegador)';
            btnIp.addEventListener('click', () => {
                chrome.permissions.request({ permissions: ['webRequest'] }, (ok) => {
                    if (chrome.runtime && chrome.runtime.lastError) return;
                    if (ok) {
                        capturaRedeOrigensAtiva = true;
                        subOrigensConsultadasTabId = 0;
                        consultarSubOrigensAbaSobDemanda(idAbaAtual);
                    }
                });
            });
            box.appendChild(btnIp);
        }
        box.style.display = 'flex';
    }

    function consultarSubOrigensAbaSobDemanda(tabId) {
        const idNum = Number(tabId || 0);
        if (!idNum || idNum === subOrigensConsultadasTabId) return;
        if (typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') return;
        subOrigensConsultadasTabId = idNum;
        chrome.runtime.sendMessage({ acao: 'OBTER_ORIGENS_ABA', tabId: idNum }, (resp) => {
            if (chrome.runtime && chrome.runtime.lastError) return;
            if (!resp || !resp.ok || !Array.isArray(resp.origens)) return;
            capturaRedeOrigensAtiva = Boolean(resp.capturaRedeAtiva);
            const hostMainLow = String(hostnameAbaAtual || '').toLowerCase();
            cacheSubOrigensAba = resp.origens
                .filter((o) => o && o.hostname && String(o.hostname).toLowerCase() !== hostMainLow)
                .sort((a, b) => {
                    const fa = (Array.isArray(a.fontes) && a.fontes.includes('sub_frame')) ? 1 : 0;
                    const fb = (Array.isArray(b.fontes) && b.fontes.includes('sub_frame')) ? 1 : 0;
                    return (fb - fa) || ((b.count || 0) - (a.count || 0));
                });
            renderizarSubOrigensPopup();
        });
    }


    /*
     * FUNCAO: carregarEstadoInicial
     * OBJETIVO DE RECONSTRUCAO: Ler configuracoes do chrome.storage.sync e
     * identificar a URL da aba ativa na janela atual.
     */
    async function atualizarCartaoEstilosTemasPopup(urlAlvo, forcarRecarga = false) {
        if (!containerAmpuletas) return;
        if (!motorEstilosPopup || !urlAlvo) {
            containerAmpuletas.style.display = 'none';
            return;
        }
        const seq = ++seqAtualizacaoEstilosPopup;
        try {
            if (forcarRecarga || !estadoEstilosPopup) {
                estadoEstilosPopup = await motorEstilosPopup.carregarEstadoCompleto();
            }
            if (seq !== seqAtualizacaoEstilosPopup) return;
            const info = motorEstilosPopup.obterTemasAplicaveisParaUrl(urlAlvo);
            const compativeis = Array.isArray(info && info.compativeis) ? info.compativeis : [];
            const aplicaveis = Array.isArray(info && info.aplicaveis) ? info.aplicaveis : [];
            const regrasAvulsas = Number((info && info.regrasAvulsasCount) || 0);

            if (compativeis.length === 0 && regrasAvulsas === 0) {
                containerAmpuletas.style.display = 'none';
                if (listaTemasPopup) listaTemasPopup.replaceChildren();
                return;
            }

            if (tituloAmpuletas) tituloAmpuletas.textContent = 'Estilos e Temas Personalizados';
            if (resumoTemasCabecalhoPopup) {
                if (compativeis.length === 1) {
                    resumoTemasCabecalhoPopup.textContent = compativeis[0].nome || compativeis[0].id;
                    resumoTemasCabecalhoPopup.title = compativeis[0].nome || compativeis[0].id;
                } else if (compativeis.length > 1) {
                    const primeiroAtivo = aplicaveis[0] || compativeis[0];
                    resumoTemasCabecalhoPopup.textContent = (aplicaveis.length === 1 && primeiroAtivo)
                        ? (primeiroAtivo.nome || '1 tema ativo')
                        : `${aplicaveis.length}/${compativeis.length} temas`;
                    resumoTemasCabecalhoPopup.title = compativeis.map((t) => `${t.ativo !== false ? '✅' : '⏸️'} ${t.nome}`).join('\n');
                } else {
                    resumoTemasCabecalhoPopup.textContent = `${regrasAvulsas} regra(s)`;
                    resumoTemasCabecalhoPopup.title = '';
                }
            }
            if (subtituloAmpuletas) {
                if (compativeis.length === 1) {
                    subtituloAmpuletas.textContent = `Tema: ${compativeis[0].nome || compativeis[0].id}`;
                    subtituloAmpuletas.title = compativeis[0].descricao || compativeis[0].nome || '';
                } else if (compativeis.length > 1) {
                    subtituloAmpuletas.textContent = `${aplicaveis.length} de ${compativeis.length} temas ativos nesta página`;
                    subtituloAmpuletas.title = compativeis.map((t) => `${t.ativo !== false ? '✅' : '⏸️'} ${t.nome}`).join('\n');
                } else {
                    subtituloAmpuletas.textContent = `${regrasAvulsas} regra(s) de estilo ativa(s) nesta página`;
                    subtituloAmpuletas.title = '';
                }
            }

            const globalAtivo = Boolean(!checkAmpuletas || checkAmpuletas.checked);
            const operacional = globalAtivo && (aplicaveis.length > 0 || regrasAvulsas > 0);
            aplicarIndicadorDiscreto(iconeStatusAmpuletas, operacional, operacional ? 'Operacional' : 'Inoperacional');

            if (listaTemasPopup) {
                listaTemasPopup.replaceChildren();
                if (compativeis.length > 0) {
                    listaTemasPopup.style.display = 'flex';
                    compativeis.forEach((tema) => {
                        const linha = document.createElement('div');
                        linha.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;opacity:' + (globalAtivo ? '1' : '0.6') + ';';

                        const infoTema = document.createElement('div');
                        infoTema.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;';

                        const nomeTema = document.createElement('span');
                        nomeTema.style.cssText = 'font-size:11px;font-weight:400;font-family:"Arial Narrow","Roboto Condensed","Segoe UI",sans-serif;font-stretch:condensed;letter-spacing:-0.25px;color:var(--texto-forte);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                        nomeTema.textContent = tema.nome || tema.id;
                        nomeTema.title = tema.descricao || tema.nome || '';

                        infoTema.appendChild(nomeTema);

                        const lblSw = document.createElement('label');
                        lblSw.className = 'switch';
                        lblSw.title = `${tema.ativo !== false ? 'Desativar' : 'Ativar'} tema "${tema.nome || tema.id}"`;

                        const chkTema = document.createElement('input');
                        chkTema.type = 'checkbox';
                        chkTema.checked = tema.ativo !== false;
                        chkTema.addEventListener('change', async () => {
                            if (!estadoEstilosPopup || !Array.isArray(estadoEstilosPopup.temas)) return;
                            const alvo = estadoEstilosPopup.temas.find((t) => t && t.id === tema.id);
                            if (alvo) alvo.ativo = chkTema.checked;
                            await motorEstilosPopup.salvarEstadoUsuario(estadoEstilosPopup);
                            await atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                        });

                        const sld = document.createElement('span');
                        sld.className = 'slider';
                        lblSw.append(chkTema, sld);

                        const btnInspTema = document.createElement('button');
                        btnInspTema.type = 'button';
                        btnInspTema.className = 'btn-modo';
                        btnInspTema.style.cssText = 'padding:1px 5px;font-size:10px;line-height:1.2;';
                        btnInspTema.textContent = '🔍';
                        btnInspTema.title = `Inspecionar sob demanda quantos objetos este tema afeta na aba atual`;

                        const boxDetTema = document.createElement('div');
                        boxDetTema.style.cssText = 'display:none;margin-top:3px;padding:5px 7px;border-radius:4px;background:var(--fundo-pagina,#f8fafc);border:1px solid var(--borda,#cbd5e1);font-size:10px;color:var(--texto-principal,#334155);white-space:pre-wrap;line-height:1.35;';

                        btnInspTema.addEventListener('click', async () => {
                            if (boxDetTema.style.display === 'block') {
                                boxDetTema.style.display = 'none';
                                return;
                            }
                            boxDetTema.style.display = 'block';
                            boxDetTema.textContent = 'Inspecionando na aba ativa...';
                            try {
                                const regras = Array.isArray(tema.regras) ? tema.regras : [];
                                const seletoresInfo = regras.map((r) => {
                                    const sel = (r && (r.seletor || r.expressao || r.css)) ? String(r.seletor || r.expressao || r.css).trim() : '';
                                    const nomeR = (r && (r.nome || r.descricao || r.rotulo || sel)) ? String(r.nome || r.descricao || r.rotulo || sel) : 'Regra';
                                    return { nome: nomeR, seletor: sel };
                                }).filter((x) => x.seletor);
                                if (seletoresInfo.length === 0) {
                                    boxDetTema.textContent = `${regras.length} regra(s) configurada(s) neste tema.`;
                                    return;
                                }
                                const abasAt = await new Promise((res) => chrome.tabs.query({ active: true, currentWindow: true }, (ts) => res(ts || [])));
                                const tabId = abasAt[0] && abasAt[0].id;
                                if (!tabId || !chrome.scripting || typeof chrome.scripting.executeScript !== 'function') {
                                    boxDetTema.textContent = `${seletoresInfo.length} regra(s) configurada(s) neste tema.`;
                                    return;
                                }
                                const execRes = await chrome.scripting.executeScript({
                                    target: { tabId, allFrames: true },
                                    func: (lista) => {
                                        const selsValidos = [];
                                        const nomeEl = (el) => {
                                            if (!el) return '';
                                            if (el.id) return '#' + el.id;
                                            const nm = el.getAttribute && el.getAttribute('name');
                                            if (nm) return nm;
                                            const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean)[0] : '';
                                            if (cls) return '.' + cls;
                                            return String(el.tagName || 'el').toLowerCase();
                                        };
                                        const resLista = lista.map((it) => {
                                            let els = [];
                                            try {
                                                els = Array.from(document.querySelectorAll(it.seletor));
                                                if (els.length > 0) selsValidos.push(it.seletor);
                                            } catch (_) { els = []; }
                                            const nomes = Array.from(new Set(els.map(nomeEl).filter(Boolean))).slice(0, 8);
                                            return { nome: it.nome, seletor: it.seletor, qtd: els.length, nomes };
                                        });
                                        if (selsValidos.length > 0) {
                                            const idTmp = 'jusgov-lupa-expor-temp';
                                            const ant = document.getElementById(idTmp);
                                            if (ant) ant.remove();
                                            const st = document.createElement('style');
                                            st.id = idTmp;
                                            st.textContent = selsValidos.join(', ') + ' { display: revert !important; visibility: visible !important; opacity: 1 !important; pointer-events: auto !important; outline: 2px solid #f59e0b !important; outline-offset: 1px !important; }';
                                            (document.head || document.documentElement).appendChild(st);
                                            setTimeout(() => { try { st.remove(); } catch (_) { } }, 4000);
                                        }
                                        return resLista;
                                    },
                                    args: [seletoresInfo]
                                });
                                const totais = new Map();
                                (execRes || []).forEach((fr) => {
                                    (Array.isArray(fr && fr.result) ? fr.result : []).forEach((item) => {
                                        if (!item || !(Number(item.qtd) > 0)) return;
                                        const k = item.seletor;
                                        const ant = totais.get(k) || { seletor: item.seletor, qtd: 0, nomes: new Set() };
                                        ant.qtd += Number(item.qtd || 0);
                                        (Array.isArray(item.nomes) ? item.nomes : []).forEach((nm) => ant.nomes.add(nm));
                                        totais.set(k, ant);
                                    });
                                });
                                let somaTotal = 0;
                                const linhasResumo = [];
                                totais.forEach((v) => {
                                    somaTotal += v.qtd;
                                    const listaNomes = Array.from(v.nomes).slice(0, 6).join(', ');
                                    const selCurto = v.seletor.length > 52 ? (v.seletor.slice(0, 49) + '...') : v.seletor;
                                    linhasResumo.push(`${selCurto} > ${listaNomes || (v.qtd + ' obj')}`);
                                });
                                if (linhasResumo.length === 0) {
                                    boxDetTema.textContent = '0 classes modificadas, 0 objetos afetados nesta página.';
                                } else {
                                    boxDetTema.textContent = `${linhasResumo.length} classes modificadas, ${somaTotal} objetos afetados:\n` + linhasResumo.join('\n');
                                }
                            } catch (_) {
                                boxDetTema.textContent = 'Não foi possível inspecionar esta aba.';
                            }
                        });

                        const wrapTema = document.createElement('div');
                        wrapTema.style.cssText = 'display:flex;flex-direction:column;';
                        linha.append(infoTema, btnInspTema, lblSw);
                        wrapTema.append(linha, boxDetTema);
                        listaTemasPopup.appendChild(wrapTema);
                    });
                } else {
                    listaTemasPopup.style.display = 'none';
                }
            }

            containerAmpuletas.style.display = 'flex';
        } catch (_) {
            containerAmpuletas.style.display = 'none';
        }
    }

    function carregarEstadoInicial() {
        if (typeof JusGovCfgDefaults !== 'undefined' && typeof JusGovCfgDefaults.carregarCatalogoPerfisJson === 'function') {
            JusGovCfgDefaults.carregarCatalogoPerfisJson(typeof chrome !== 'undefined' ? chrome : null).catch(() => { });
        }
        /* Passo 3.1: Ler chaves salvas na nuvem com sobreposicao local pendente (anti-cota) */
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.get([
                'modoTurbo',
                'urlsTurbo',
                'urlsTurboExcecoes',
                'ativoAmpuletas',
                'automatePjeAtivo',
                'manterFormatacaoBasica',
                'nivelFiltroFormatacao',
                'listaPerfis',
                'perfilAtivoId'
            ], async (config) => {
                const cfg = { ...(config || {}) };
                try {
                    if (chrome.storage.session) {
                        const ses = await chrome.storage.session.get(['cacheConfigJusGov']);
                        if (ses && ses.cacheConfigJusGov && typeof ses.cacheConfigJusGov === 'object') {
                            Object.assign(cfg, ses.cacheConfigJusGov);
                        }
                    }
                } catch (_) { }
                try {
                    if (chrome.storage.local) {
                        const loc = await chrome.storage.local.get(['jusgovConfigSyncPendente', 'perfilAtivoId']);
                        if (loc && typeof loc.perfilAtivoId === 'string' && loc.perfilAtivoId.trim()) {
                            cfg.perfilAtivoId = loc.perfilAtivoId.trim();
                        }
                        if (loc && loc.jusgovConfigSyncPendente && typeof loc.jusgovConfigSyncPendente === 'object') {
                            Object.assign(cfg, loc.jusgovConfigSyncPendente);
                        }
                    }
                } catch (_) { }
                const modo = cfg.modoTurbo || 'global';
                cacheUrlsTurbo = Array.isArray(cfg.urlsTurbo) ? cfg.urlsTurbo : [];
                cacheUrlsTurboExcecoes = Array.isArray(cfg.urlsTurboExcecoes)
                    ? cfg.urlsTurboExcecoes
                    : ((typeof JusGovCfgDefaults !== 'undefined' && Array.isArray(JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES)) ? [...JusGovCfgDefaults.PADROES_DEFAULT_EXCECOES] : []);

                if (Array.isArray(cfg.listaPerfis) && cfg.listaPerfis.length > 0) {
                    renderizarSeletorPerfisPopup(cfg.listaPerfis, cfg.perfilAtivoId || 'padrao');
                } else if (chrome.runtime && chrome.runtime.sendMessage) {
                    chrome.runtime.sendMessage({ acao: 'OBTER_PERFIS' }, (resp) => {
                        if (chrome.runtime.lastError) return;
                        if (resp && resp.ok && Array.isArray(resp.listaPerfis)) {
                            renderizarSeletorPerfisPopup(resp.listaPerfis, resp.perfilAtivoId);
                        }
                    });
                }

                atualizarInterfaceModo(modo);
                const ampuletasAtivo = (cfg.ativoAmpuletas !== false);
                if (checkAmpuletas) checkAmpuletas.checked = ampuletasAtivo;
                aplicarIndicadorDiscreto(iconeStatusAmpuletas, ampuletasAtivo, ampuletasAtivo ? 'Operacional' : 'Inoperacional');
                atualizarVisibilidadeAutomatePopup(Boolean(cfg.automatePjeAtivo), false);
                atualizarBotaoDominioAba();
            });
        }

        /* Passo 3.2: Consultar a aba ativa para extrair URL completa e hostname (com fallback lastFocusedWindow) */
        const aplicarAbaAtiva = (tabs) => {
            const aba = Array.isArray(tabs) && tabs[0] ? tabs[0] : null;
            const urlBruta = aba ? (aba.url || aba.pendingUrl || '') : '';
            if (urlBruta) {
                try {
                    const urlObj = new URL(urlBruta);
                    if (urlObj.protocol === 'http:' || urlObj.protocol === 'https:') {
                        idAbaAtual = Number((aba && aba.id) || 0);
                        urlAbaAtual = urlBruta;
                        hostnameAbaAtual = urlObj.hostname;
                        mascaraDominioAbaAtual = `*://${hostnameAbaAtual}/*`;
                    }
                } catch (_) {}
            }
            atualizarBotaoDominioAba();
            if (idAbaAtual > 0) consultarSubOrigensAbaSobDemanda(idAbaAtual);
        };
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                const aba = Array.isArray(tabs) && tabs[0] ? tabs[0] : null;
                if (aba && (aba.url || aba.pendingUrl)) {
                    aplicarAbaAtiva(tabs);
                } else {
                    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabsFallback) => {
                        aplicarAbaAtiva(tabsFallback);
                    });
                }
            });
        }
    }

    function salvarPreferenciaPopupDiferida(patch, callback) {
        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
            chrome.runtime.sendMessage({ acao: 'AGENDAR_SYNC_NUVEM_DIFERIDO', payload: patch }, () => {
                if (typeof callback === 'function') callback();
            });
            return;
        }
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
            chrome.storage.sync.set(patch, callback);
        }
    }

    /* Passo 4.1: Eventos dos botoes de Modo de Execucao com blindagem defensiva */
    adicionarOuvinteSeguro(btnModoGlobal, 'click', () => {
        atualizarInterfaceModo('global');
        atualizarBotaoDominioAba();
        salvarPreferenciaPopupDiferida({ modoTurbo: 'global' });
    });

    adicionarOuvinteSeguro(btnModoUrl, 'click', () => {
        atualizarInterfaceModo('url');
        atualizarBotaoDominioAba();
        salvarPreferenciaPopupDiferida({ modoTurbo: 'url' });
    });

    adicionarOuvinteSeguro(btnModoDesligado, 'click', () => {
        atualizarInterfaceModo('desligado');
        salvarPreferenciaPopupDiferida({ modoTurbo: 'desligado' });
    });

    /* Passo 4.2: Evento do botao de incluir/remover dominio da aba atual (Permitidos ou Exceções conforme o modo) */
    adicionarOuvinteSeguro(btnAlternarDominioAba, 'click', () => {
        if (!hostnameAbaAtual || !mascaraDominioAbaAtual) return;

        const ehModoGlobal = (modoOperacionalAtual === 'global');
        const listaAlvo = ehModoGlobal ? cacheUrlsTurboExcecoes : cacheUrlsTurbo;
        const idxExistente = listaAlvo.findIndex(u =>
            u && u !== '<all_urls>' && u.toLowerCase().includes(hostnameAbaAtual.toLowerCase())
        );

        if (idxExistente !== -1) {
            listaAlvo.splice(idxExistente, 1);
        } else {
            listaAlvo.push(mascaraDominioAbaAtual);
        }

        const patch = ehModoGlobal
            ? { urlsTurboExcecoes: cacheUrlsTurboExcecoes }
            : { urlsTurbo: cacheUrlsTurbo };
        salvarPreferenciaPopupDiferida(patch, () => {
            atualizarBotaoDominioAba();
        });
    });

    /* Passo 4.4: Evento do switch mestre "Estilos e Temas Personalizados" */
    adicionarOuvinteSeguro(checkAmpuletas, 'change', (e) => {
        const ativoAmp = Boolean(e.target.checked);
        aplicarIndicadorDiscreto(iconeStatusAmpuletas, ativoAmp, ativoAmp ? 'Operacional' : 'Inoperacional');
        salvarPreferenciaPopupDiferida({ ativoAmpuletas: ativoAmp }, () => {
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'estilosTemasAtualizados' }).catch(() => { });
            }
            atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
        });
    });

    /* Passo 4.4.1: Eventos do switch e botoes "Automação de Tarefas" com sincronizacao online na aba ativa */
    function sincronizarEstadoAutomateOnlineAbaAtiva(ativo, restaurarBarra = true) {
        if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const tabId = tabs && tabs[0] && tabs[0].id;
            if (!tabId) return;
            chrome.tabs.sendMessage(tabId, {
                acao: 'atualizarEstadoModulo',
                automatePjeAtivo: ativo,
                restaurarBarra,
                expandirBarra: Boolean(ativo && restaurarBarra)
            }, () => {
                if (chrome.runtime && chrome.runtime.lastError && typeof chrome.runtime.sendMessage === 'function') {
                    chrome.runtime.sendMessage({
                        acao: 'AUTOMATE_GARANTIR_INJECAO_ABA',
                        tabId,
                        ativo,
                        restaurarBarra,
                        expandirBarra: Boolean(ativo && restaurarBarra)
                    });
                }
            });
        });
    }

    adicionarOuvinteSeguro(checkAutomatePje, 'change', (e) => {
        const ativo = Boolean(e.target.checked);
        if (!ativo) {
            atualizarIconeBotaoBarraAutomatePopup(false);
            if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
                chrome.runtime.sendMessage({ acao: 'AUTOMATE_ENCERRAR_SESSAO', escopo: 'todas' }, () => { if (chrome.runtime) void chrome.runtime.lastError; });
            }
            if (typeof consultarEstadoBarraAutomateAbaAtiva === 'function') {
                setTimeout(consultarEstadoBarraAutomateAbaAtiva, 150);
            }
        }
        atualizarVisibilidadeAutomatePopup(ativo, false);
        salvarPreferenciaPopupDiferida({ automatePjeAtivo: ativo });
        sincronizarEstadoAutomateOnlineAbaAtiva(ativo, false);
    });

    adicionarOuvinteSeguro(btnIconeAutomateDesativado, 'click', (ev) => {
        if (ev && (ev.ctrlKey || ev.metaKey)) {
            abrirStudioAutomateNovaAba({});
            return;
        }
        atualizarVisibilidadeAutomatePopup(true, true);
        salvarPreferenciaPopupDiferida({ automatePjeAtivo: true });
        sincronizarEstadoAutomateOnlineAbaAtiva(true, false);
    });

    const enviarComandoAutomateParaAbaAtiva = (a, f = false, cb = null) => _popUi.enviarComandoAutomateParaAbaAtiva && _popUi.enviarComandoAutomateParaAbaAtiva(atualizarIconeBotaoBarraAutomatePopup, a, f, cb);

    adicionarOuvinteSeguro(btnAbrirStudioAutomatePopup, 'click', () => {
        abrirStudioAutomateNovaAba({});
    });

    adicionarOuvinteSeguro(btnNovoContextoAutomatePopup, 'click', () => {
        abrirStudioAutomateNovaAba({ novoContexto: true });
    });

    adicionarOuvinteSeguro(btnRestaurarBarraAutomatePopup, 'click', (ev) => {
        if (ev && (ev.ctrlKey || ev.metaKey)) {
            abrirStudioAutomateNovaAba({});
            return;
        }
        enviarComandoAutomateParaAbaAtiva('AUTOMATE_ALTERNAR_BARRA', false, () => {
            consultarEstadoBarraAutomateAbaAtiva();
        });
    });

    /* Passo 4.5: Evento de abertura da pagina completa de Opcoes e Central de Ajuda */
    adicionarOuvinteSeguro(btnAbrirOpcoes, 'click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime) {
            const urlOpcoes = chrome.runtime.getURL ? chrome.runtime.getURL('src/cfg/options.html') : 'options.html';
            if (chrome.tabs && chrome.tabs.create) {
                chrome.tabs.create({ url: urlOpcoes, active: true });
            } else {
                window.open(urlOpcoes);
            }
        }
        window.close();
    });

    /* Passo 4.5.1: Botao Help / Bugs Online (Joaninha - Secao 6.135 / FEAT-28) */
    adicionarOuvinteSeguro(btnBugsOnline, 'click', () => {
        const urlRepo = 'https://github.com/smarca/AddonChrome-GovBR';
        if (typeof chrome !== 'undefined' && chrome.windows && typeof chrome.windows.create === 'function') {
            chrome.windows.create({ url: urlRepo, focused: true }).catch(() => {
                window.open(urlRepo, '_blank', 'noopener,noreferrer');
            });
        } else {
            window.open(urlRepo, '_blank', 'noopener,noreferrer');
        }
        window.close();
    });

    const instanciaProdutividadePopup = (typeof window !== 'undefined' && typeof window.JusGovModuloProdutividade === 'function')
        ? new window.JusGovModuloProdutividade()
        : null;

    const atualizarContadoresProdutividadePopup = () => _popUi.atualizarContadoresProdutividadePopup && _popUi.atualizarContadoresProdutividadePopup(rodapeProdutividadeOnline, instanciaProdutividadePopup);

    /* Passo 4.6: Escutar alteracoes externas no storage (ex: Duplo Esc na pagina) */
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync') {
                if (changes.listaPerfis) {
                    carregarEstadoInicial();
                    atualizarContadoresProdutividadePopup();
                    return;
                }
                if (changes.modoTurbo) atualizarInterfaceModo(changes.modoTurbo.newValue);
                if (changes.ativoAmpuletas !== undefined) {
                    const ativoAmp = (changes.ativoAmpuletas.newValue !== false);
                    if (checkAmpuletas) checkAmpuletas.checked = ativoAmp;
                    atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                }
                if (changes.regrasMapeamentoElementos !== undefined) {
                    atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
                }
                if (changes.automatePjeAtivo !== undefined) {
                    atualizarVisibilidadeAutomatePopup(Boolean(changes.automatePjeAtivo.newValue), false);
                }
                if (changes.urlsTurbo) {
                    cacheUrlsTurbo = Array.isArray(changes.urlsTurbo.newValue) ? changes.urlsTurbo.newValue : [];
                    atualizarBotaoDominioAba();
                }
                if (
                    changes.pomodoroAtivo || changes.pomodoroProporcao || changes.pomodoroFocoMinutos ||
                    changes.pomodoroCiclos || changes.pomodoroModoAviso || changes.pomodoroEstiloMinipopup ||
                    changes.tempoTrabalhoCorridoAtivo || changes.tempoTrabalhoAtivoAtivo
                ) {
                    atualizarContadoresProdutividadePopup();
                }
            } else if (area === 'local' && changes.estilosTemasPersonalizados) {
                atualizarCartaoEstilosTemasPopup(urlAbaAtual, true);
            } else if (area === 'local' && (changes.jusgovTrabalhoEstado || changes.jusgovProdNuvemMeta || changes.jusgovPomodoroBarraEstadoGlobal)) {
                atualizarContadoresProdutividadePopup();
            } else if (area === 'local' && (changes.jusgovConfigSyncPendente || changes.perfilAtivoId)) {
                carregarEstadoInicial();
                atualizarContadoresProdutividadePopup();
            }
        });
    }

    if (selectPerfilPopup) {
        selectPerfilPopup.addEventListener('change', () => {
            const novoPerfilId = selectPerfilPopup.value;
            if (!novoPerfilId || typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) return;
            selectPerfilPopup.disabled = true;
            chrome.runtime.sendMessage({ acao: 'ALTERNAR_PERFIL', perfilId: novoPerfilId }, (resp) => {
                selectPerfilPopup.disabled = false;
                if (chrome.runtime.lastError) return;
                if (resp && resp.ok) {
                    carregarEstadoInicial();
                    if (!resp.miniTipExibidoNaAba && avisoMiniTipPopup) {
                        const nomeSel = (resp.perfil && resp.perfil.nome) ? resp.perfil.nome : novoPerfilId;
                        avisoMiniTipPopup.textContent = `Perfil de Uso:\n${nomeSel}`;
                        avisoMiniTipPopup.style.display = 'block';
                        avisoMiniTipPopup.style.cursor = 'pointer';
                        avisoMiniTipPopup.onclick = () => { avisoMiniTipPopup.style.display = 'none'; };
                        if (window._jgTimerBannerPopup) clearTimeout(window._jgTimerBannerPopup);
                        window._jgTimerBannerPopup = setTimeout(() => { avisoMiniTipPopup.style.display = 'none'; }, 3500);
                    } else if (avisoMiniTipPopup) {
                        avisoMiniTipPopup.style.display = 'none';
                    }
                }
            });
        });
    }

    inicializarGruposColapsaveisPopup();
    carregarEstadoInicial();
    atualizarContadoresProdutividadePopup();
    if (rodapeProdutividadeOnline) {
        setInterval(() => {
            atualizarContadoresProdutividadePopup();
            if (checkAutomatePje && checkAutomatePje.checked) {
                consultarEstadoBarraAutomateAbaAtiva();
            }
        }, 1000);
    }
});
