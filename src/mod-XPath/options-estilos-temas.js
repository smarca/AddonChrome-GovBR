/* ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Inspetor XPath e Estilos
- Origem: src/mod-XPath/options-estilos-temas.js
- Hash: cf7fe840a6f972f4160368099d74e90f
- Sign: f011efaa9c659b11c1c56548e11fbe51f7c6580ffeaca46430a2df9e34e02bb6
- ============================================================================ */

/*
 * MÓDULO: Painel de Opções - Estilos Reutilizáveis e Temas Personalizados
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-XPath/options-estilos-temas.js
 * - Classe Exportada: OptionsEstilosTemas (self.JusGovOptionsEstilosTemas) extends BaseModulo
 * - Métodos Públicos: inicializar(deps), renderizarPainel(container)
 * - Dependências: JusGovModEstilosTemas (src/mod/mod-estilos-temas.js) e lib-seletor (captura em guia)
 * - Regras / Seções: ENG-00 (SRP <= 500 linhas), ENG-06 (Zero CSS/dados hardcoded no JS)
 */

(function (raiz, fabrica) {
    if (typeof define === 'function' && define.amd) {
        define([], fabrica);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = fabrica(raiz);
    } else {
        raiz.JusGovOptionsEstilosTemas = fabrica(raiz);
    }
}(typeof self !== 'undefined' ? self : this, function (raiz) {
    'use strict';

    const Base = (raiz && typeof raiz.JusGovBaseModulo === 'function')
        ? raiz.JusGovBaseModulo
        : class BaseFallback {
            constructor(nome) { this._nome = nome || 'OptionsEstilosTemas'; }
        };

    /* Classe principal do módulo: OptionsEstilosTemas */
    class OptionsEstilosTemas extends Base {
        #motor = null;
        #estado = { estilos: [], temas: [] };
        #containerAtivo = null;
        #temasAbertos = new Set();
        #listenerCapturaRegistrado = false;
        #deps = {
            exibirToast: () => { },
            validarExpressaoSeletor: () => true,
            normalizarExpressaoAtributo: (v) => v
        };

        constructor() {
            super('OptionsEstilosTemas');
        }

        /* Método: inicializar */
        inicializar(deps = {}) {
            if (deps && typeof deps.exibirToast === 'function') this.#deps.exibirToast = deps.exibirToast;
            if (deps && typeof deps.validarExpressaoSeletor === 'function') this.#deps.validarExpressaoSeletor = deps.validarExpressaoSeletor;
            if (deps && typeof deps.normalizarExpressaoAtributo === 'function') this.#deps.normalizarExpressaoAtributo = deps.normalizarExpressaoAtributo;

            const ClsMotor = (raiz && raiz.JusGovModEstilosTemas) || null;
            if (!this.#motor && typeof ClsMotor === 'function') {
                this.#motor = new ClsMotor({ ativo: true });
            }
            this.#registrarOuvinteCapturaObjeto();
            return true;
        }

        /* Método privado: registrar Ouvinte Captura Objeto */
        #registrarOuvinteCapturaObjeto() {
            if (this.#listenerCapturaRegistrado || typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.onChanged) return;
            this.#listenerCapturaRegistrado = true;
            chrome.storage.onChanged.addListener((changes, area) => {
                if (area !== 'local' || !changes.jusgovUltimoObjetoCapturado) return;
                const cap = changes.jusgovUltimoObjetoCapturado.newValue;
                if (!cap || cap.modoDestino !== 'estilo_tema' || !cap.temaId) return;
                const temaAlvo = (this.#estado.temas || []).find((t) => t && t.id === cap.temaId);
                if (!temaAlvo) return;
                if (!Array.isArray(temaAlvo.regras)) temaAlvo.regras = [];
                const sels = Array.isArray(cap.seletores) && cap.seletores.length > 0 ? cap.seletores : [];
                const estiloPadraoId = cap.estiloId || (this.#estado.estilos[0] && this.#estado.estilos[0].id) || 'est_minimizar_modal';
                sels.forEach((s) => {
                    if (!s || !s.expressao) return;
                    temaAlvo.regras.push({
                        id: 'reg_tema_' + Date.now() + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36))),
                        tipoSeletor: String(s.tipo || 'CSS').toUpperCase().includes('XPATH') ? 'XPATH' : 'CSS',
                        expressao: String(s.expressao).trim(),
                        estiloId: estiloPadraoId,
                        urlsEspecificas: [],
                        observacao: String(cap.obsUsuario || cap.descricao || '').slice(0, 120),
                        ativo: true
                    });
                });
                this.#salvarERerenderizar('Elemento capturado e vinculado ao tema!');
            });
        }

        /* Método privado: salvar ERerenderizar */
        async #salvarERerenderizar(msgToast = '') {
            if (this.#motor) {
                await this.#motor.salvarEstadoUsuario(this.#estado);
            }
            if (msgToast) this.#deps.exibirToast(msgToast);
            if (this.#containerAtivo && this.#containerAtivo.isConnected) {
                this.#montarDom(this.#containerAtivo);
            }
        }

        /* Método: renderizar Painel */
        async renderizarPainel(container) {
            if (!container) return false;
            this.#containerAtivo = container;
            container.replaceChildren();
            if (!this.#motor) {
                const ClsMotor = (raiz && raiz.JusGovModEstilosTemas) || null;
                if (typeof ClsMotor === 'function') this.#motor = new ClsMotor({ ativo: true });
            }
            if (!this.#motor) {
                const msg = document.createElement('div');
                msg.style.cssText = 'color:#94a3b8;font-size:12px;';
                msg.textContent = 'Motor de Estilos e Temas indisponível.';
                container.appendChild(msg);
                return false;
            }
            const carregado = await this.#motor.carregarEstadoCompleto();
            this.#estado = {
                estilos: Array.isArray(carregado.estilos) ? carregado.estilos : [],
                temas: Array.isArray(carregado.temas) ? carregado.temas : []
            };
            this.#montarDom(container);
            return true;
        }

        /* Método privado: iniciar Captura Para Tema */
        #iniciarCapturaParaTema(temaId) {
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
            chrome.tabs.query({}, (abasBrutas) => {
                const abas = (abasBrutas || []).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                if (abas.length === 0) {
                    this.#deps.exibirToast('Abra uma guia web (http/https) para selecionar o elemento.');
                    return;
                }
                const alvo = abas.find((a) => !a.active) || abas[0];
                /* Roteia pelo Service Worker para garantir injecao de captura em todos os frames da guia alvo */
                const _sendRtTema = (typeof JusGovComunicador !== 'undefined' && JusGovComunicador.enviarRuntimeSegura) ? JusGovComunicador.enviarRuntimeSegura : (_o, ..._a) => chrome.runtime.sendMessage(..._a);
                _sendRtTema('xpath', {
                    acao: 'JUSGOV_TROCAR_GUIA_SELETOR',
                    tabId: alvo.id,
                    windowId: alvo.windowId || 0,
                    iniciarCapturaPayload: {
                        acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO',
                        abaOrigemId: (typeof window !== 'undefined' && window.__jusgovAbaOrigemId) || 0,
                        modoDestino: 'estilo_tema',
                        contextoId: temaId,
                        temaId
                    }
                }, () => {
                    if (chrome.runtime) void chrome.runtime.lastError;
                });
            });
        }

        /* Método privado: montar Dom */
        #montarDom(container) {
            container.replaceChildren();

            const barraTopo = document.createElement('div');
            barraTopo.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;background:#0f172a;border:1px solid #334155;border-radius:6px;flex-wrap:wrap;';

            const resumo = document.createElement('span');
            resumo.style.cssText = 'font-size:11.5px;color:#cbd5e1;';
            resumo.textContent = `Temas configurados: ${this.#estado.temas.length} | Estilos reutilizáveis: ${this.#estado.estilos.length} (use "//dominio/*" para associar domínios independente de http/https).`;

            const acoesTopo = document.createElement('div');
            acoesTopo.style.cssText = 'display:inline-flex;gap:6px;flex-wrap:wrap;';

            const criarBtn = (txt, corBorda, corTxt, aoClicar, prim = false) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = prim ? 'btn btn-primario' : 'btn btn-secundario';
                b.style.cssText = prim
                    ? 'font-size:11px;padding:4px 10px;'
                    : `font-size:11px;padding:4px 9px;border-color:${corBorda};color:${corTxt};`;
                b.textContent = txt;
                b.addEventListener('click', aoClicar);
                return b;
            };

            const inpImportar = document.createElement('input');
            inpImportar.type = 'file';
            inpImportar.accept = '.json,.md,application/json,text/markdown';
            inpImportar.style.display = 'none';
            inpImportar.addEventListener('change', (e) => {
                const arq = e.target.files && e.target.files[0];
                if (!arq) return;
                const leitor = new FileReader();
                leitor.onload = async (ev) => {
                    try {
                        let txt = String(ev.target.result || '');
                        const nomeArq = String(arq.name || '').toLowerCase();
                        if (nomeArq.endsWith('.md') || (!nomeArq.endsWith('.json') && txt.trim().startsWith('#'))) {
                            const m = txt.match(/```json\s*([\s\S]*?)```/i);
                            if (m && m[1]) txt = m[1].trim();
                        }
                        const dados = (typeof window !== 'undefined' && window.JusGovCfgDefaults && typeof window.JusGovCfgDefaults.parsearJsonComComentarios === 'function')
                            ? window.JusGovCfgDefaults.parsearJsonComComentarios(txt)
                            : JSON.parse(txt);
                        const novosEst = Array.isArray(dados && dados.estilos) ? dados.estilos : (Array.isArray(dados && dados.estilosPadrao) ? dados.estilosPadrao : null);
                        const novosTemas = Array.isArray(dados && dados.temas) ? dados.temas : (Array.isArray(dados && dados.temasPadrao) ? dados.temasPadrao : null);
                        if (!novosEst && !novosTemas) {
                            this.#deps.exibirToast('Erro: JSON deve conter "estilos" e/ou "temas".');
                            return;
                        }
                        if (novosEst) this.#estado.estilos = novosEst;
                        if (novosTemas) this.#estado.temas = novosTemas;
                        await this.#salvarERerenderizar('Estilos e Temas importados com sucesso!');
                    } catch (_) {
                        this.#deps.exibirToast('Erro: Arquivo de Estilos e Temas inválido.');
                    }
                };
                leitor.readAsText(arq);
                inpImportar.value = '';
            });

            const btnExportar = criarBtn('⬇', '#475569', '#e2e8f0', () => this.#exportarEstilosTemas());
            btnExportar.title = 'Exportar Estilos e Temas Personalizados (.json ou .md)';
            const btnImportar = criarBtn('⬆', '#475569', '#e2e8f0', () => inpImportar.click());
            btnImportar.title = 'Importar Estilos e Temas Personalizados (.json ou .md)';

            acoesTopo.append(
                criarBtn('➕ Novo Tema', '#38bdf8', '#7dd3fc', () => {
                    const novoId = 'tema_usr_' + Date.now();
                    const idPadraoEst = (this.#estado.estilos[0] && this.#estado.estilos[0].id) || 'est_minimizar_modal';
                    this.#temasAbertos.add(novoId);
                    this.#estado.temas.unshift({
                        id: novoId,
                        nome: 'Novo Tema Personalizado',
                        descricao: 'Alterações visuais personalizadas por domínio/URL',
                        ativo: true,
                        urlsAplicaveis: ['*'],
                        regras: [{
                            id: 'reg_usr_' + Date.now(),
                            tipoSeletor: 'CSS',
                            expressao: '',
                            estiloId: idPadraoEst,
                            urlsEspecificas: [],
                            observacao: '',
                            ativo: true
                        }]
                    });
                    this.#montarDom(container);
                }),
                criarBtn('🎨 Novo Estilo Reutilizável', '#a855f7', '#d8b4fe', () => {
                    this.#estado.estilos.push({
                        id: 'est_usr_' + Date.now(),
                        nome: 'Novo Estilo CSS',
                        categoria: 'custom',
                        descricao: 'Estilo reutilizável personalizado',
                        declaracoesCss: 'opacity: 0.85 !important;',
                        padrao: false
                    });
                    this.#montarDom(container);
                }),
                btnExportar,
                btnImportar,
                inpImportar,
                criarBtn('↺ Restaurar Padrões', '#f59e0b', '#fcd34d', async () => {
                    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
                        if (!window.confirm('Restaurar Estilos e Temas Personalizados para os padrões de fábrica?')) return;
                    }
                    this.#temasAbertos.clear();
                    await this.#motor.restaurarPadroesFabrica();
                    await this.renderizarPainel(container);
                    this.#deps.exibirToast('Temas e estilos restaurados aos padrões de fábrica.');
                }),
                criarBtn('💾 Salvar', '#10b981', '#ffffff', () => {
                    this.#salvarERerenderizar('Estilos e Temas Personalizados salvos!');
                }, true)
            );

            barraTopo.append(resumo, acoesTopo);
            container.appendChild(barraTopo);

            // Secao recolhivel: Catalogo de Estilos Reutilizaveis
            const detEstilos = document.createElement('details');
            detEstilos.style.cssText = 'border:1px solid #334155;border-radius:6px;background:#0f172a;overflow:hidden;';
            const sumEstilos = document.createElement('summary');
            sumEstilos.style.cssText = 'padding:8px 12px;font-size:12px;font-weight:700;color:#c084fc;cursor:pointer;user-select:none;';
            sumEstilos.textContent = `🎨 Catálogo de Estilos Reutilizáveis (${this.#estado.estilos.length} estilos - inclui Bloqueio Total e Minimizar Modal Não-Invasivo)`;
            detEstilos.appendChild(sumEstilos);

            const gradeEstilos = document.createElement('div');
            gradeEstilos.style.cssText = 'padding:10px;border-top:1px solid #334155;display:flex;flex-direction:column;gap:8px;';
            this.#estado.estilos.forEach((est, idxEst) => {
                const linhaEst = document.createElement('div');
                linhaEst.style.cssText = 'display:grid;grid-template-columns:minmax(180px,1fr) minmax(240px,2fr) auto;gap:8px;align-items:center;background:#1e293b;padding:7px 10px;border-radius:6px;border:1px solid #334155;';

                const inpNome = document.createElement('input');
                inpNome.type = 'text';
                inpNome.value = est.nome || '';
                inpNome.title = est.descricao || est.id;
                inpNome.style.cssText = 'padding:4px 8px;font-size:11.5px;font-weight:600;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:4px;';
                inpNome.addEventListener('input', () => { est.nome = inpNome.value; });

                const inpCss = document.createElement('input');
                inpCss.type = 'text';
                inpCss.value = est.declaracoesCss || '';
                inpCss.placeholder = 'Ex.: opacity: 0.1 !important; pointer-events: none !important;';
                inpCss.style.cssText = 'padding:4px 8px;font-size:11px;font-family:monospace;background:#0f172a;color:#a5f3fc;border:1px solid #475569;border-radius:4px;';
                inpCss.addEventListener('input', () => { est.declaracoesCss = inpCss.value; });

                const boxDirEst = document.createElement('div');
                boxDirEst.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
                const badgeId = document.createElement('code');
                badgeId.style.cssText = 'font-size:10px;color:#94a3b8;';
                badgeId.textContent = est.padrao ? 'padrão' : 'custom';
                boxDirEst.appendChild(badgeId);
                if (!est.padrao) {
                    const btnDelEst = criarBtn('🗑️', '#ef4444', '#f87171', () => {
                        this.#estado.estilos.splice(idxEst, 1);
                        this.#montarDom(container);
                    });
                    boxDirEst.appendChild(btnDelEst);
                }
                linhaEst.append(inpNome, inpCss, boxDirEst);
                gradeEstilos.appendChild(linhaEst);
            });
            detEstilos.appendChild(gradeEstilos);
            container.appendChild(detEstilos);

            // Lista de Temas (Colapsados por padrao)
            this.#estado.temas.forEach((tema, idxTema) => {
                const regrasTema = Array.isArray(tema.regras) ? tema.regras : [];
                const cardTema = document.createElement('details');
                cardTema.open = this.#temasAbertos.has(tema.id);
                cardTema.style.cssText = 'border:1px solid #334155;border-radius:8px;background:#1e293b;overflow:hidden;';
                cardTema.addEventListener('toggle', () => {
                    if (cardTema.open) this.#temasAbertos.add(tema.id);
                    else this.#temasAbertos.delete(tema.id);
                });

                const sumTema = document.createElement('summary');
                sumTema.style.cssText = 'padding:8px 12px;cursor:pointer;display:flex;align-items:center;gap:8px;user-select:none;flex-wrap:wrap;';

                const chkTema = document.createElement('input');
                chkTema.type = 'checkbox';
                chkTema.checked = tema.ativo !== false;
                chkTema.title = 'Ativar ou desativar este tema';
                chkTema.addEventListener('click', (e) => { e.stopPropagation(); });
                chkTema.addEventListener('change', () => {
                    tema.ativo = chkTema.checked;
                    this.#salvarERerenderizar(`${chkTema.checked ? '✅ Tema ativado' : '⏸️ Tema desativado'}: ${tema.nome}`);
                });

                const lblNomeSum = document.createElement('span');
                lblNomeSum.style.cssText = 'font-size:12px;font-weight:700;color:#38bdf8;';
                lblNomeSum.textContent = tema.nome || 'Tema sem nome';

                const lblUrlsSum = document.createElement('code');
                const urlsTxt = (Array.isArray(tema.urlsAplicaveis) && tema.urlsAplicaveis.length > 0 ? tema.urlsAplicaveis : ['*']).join(', ');
                lblUrlsSum.style.cssText = 'font-size:10.5px;color:#7dd3fc;background:#0f172a;padding:1px 6px;border-radius:4px;border:1px solid #334155;max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                lblUrlsSum.textContent = urlsTxt;
                lblUrlsSum.title = urlsTxt;

                const lblQtdReg = document.createElement('span');
                lblQtdReg.style.cssText = 'margin-left:auto;font-size:11px;color:#94a3b8;';
                lblQtdReg.textContent = `(${regrasTema.length} ${regrasTema.length === 1 ? 'regra' : 'regras'})`;

                sumTema.append(chkTema, lblNomeSum, lblUrlsSum, lblQtdReg);
                cardTema.appendChild(sumTema);

                const corpoTema = document.createElement('div');
                corpoTema.style.cssText = 'padding:10px 12px;border-top:1px solid #334155;display:flex;flex-direction:column;gap:8px;';

                const cabTema = document.createElement('div');
                cabTema.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

                const inpNomeTema = document.createElement('input');
                inpNomeTema.type = 'text';
                inpNomeTema.value = tema.nome || '';
                inpNomeTema.placeholder = 'Nome do Tema';
                inpNomeTema.style.cssText = 'flex:1 1 240px;padding:4px 8px;font-size:12px;font-weight:700;background:#0f172a;color:#38bdf8;border:1px solid #475569;border-radius:5px;';
                inpNomeTema.addEventListener('input', () => {
                    tema.nome = inpNomeTema.value;
                    lblNomeSum.textContent = tema.nome || 'Tema sem nome';
                });

                const inpUrlsTema = document.createElement('input');
                inpUrlsTema.type = 'text';
                inpUrlsTema.value = urlsTxt;
                inpUrlsTema.placeholder = 'URLs / Domínios (ex.: //*.jus.br/*, //portal.empresa.com/* ou *)';
                inpUrlsTema.title = 'Domínios e URLs associados ao tema separados por vírgula';
                inpUrlsTema.style.cssText = 'flex:1.4 1 260px;padding:4px 8px;font-size:11px;font-family:monospace;background:#0f172a;color:#7dd3fc;border:1px solid #334155;border-radius:5px;';
                inpUrlsTema.addEventListener('input', () => {
                    const arr = inpUrlsTema.value.split(',').map((u) => u.trim()).filter(Boolean);
                    tema.urlsAplicaveis = arr.length > 0 ? arr : ['*'];
                    lblUrlsSum.textContent = tema.urlsAplicaveis.join(', ');
                });

                const btnCapTema = criarBtn('🎯 Capturar da Guia', '#0284c7', '#38bdf8', () => {
                    this.#temasAbertos.add(tema.id);
                    this.#motor.salvarEstadoUsuario(this.#estado).then(() => this.#iniciarCapturaParaTema(tema.id));
                });
                btnCapTema.title = 'Selecionar elemento na página usando a biblioteca Seletor de Objetos da Página (CSS/XPath)';

                const btnNovaRegra = criarBtn('➕ Regra', '#334155', '#e2e8f0', () => {
                    this.#temasAbertos.add(tema.id);
                    if (!Array.isArray(tema.regras)) tema.regras = [];
                    tema.regras.push({
                        id: 'reg_usr_' + Date.now() + '_' + ((typeof JusGovInfraNativa !== 'undefined' && JusGovInfraNativa.gerarUidSeguro) ? JusGovInfraNativa.gerarUidSeguro('id') : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Date.now().toString(36))),
                        tipoSeletor: 'CSS',
                        expressao: '',
                        estiloId: (this.#estado.estilos[0] && this.#estado.estilos[0].id) || 'est_minimizar_modal',
                        urlsEspecificas: [],
                        observacao: '',
                        ativo: true
                    });
                    this.#montarDom(container);
                });

                const btnDelTema = criarBtn('🗑️', '#ef4444', '#f87171', () => {
                    this.#temasAbertos.delete(tema.id);
                    this.#estado.temas.splice(idxTema, 1);
                    this.#montarDom(container);
                });
                btnDelTema.title = 'Excluir tema';

                cabTema.append(inpNomeTema, inpUrlsTema, btnCapTema, btnNovaRegra, btnDelTema);
                corpoTema.appendChild(cabTema);

                if (tema.descricao) {
                    const subDesc = document.createElement('div');
                    subDesc.style.cssText = 'font-size:11px;color:#94a3b8;';
                    subDesc.textContent = tema.descricao;
                    corpoTema.appendChild(subDesc);
                }

                const listaRegrasWrap = document.createElement('div');
                listaRegrasWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
                regrasTema.forEach((reg, idxReg) => {
                    const ln = document.createElement('div');
                    ln.style.cssText = 'display:flex;gap:6px;align-items:center;background:#0f172a;padding:6px 8px;border-radius:5px;border:1px solid #334155;flex-wrap:wrap;';

                    const selTipo = document.createElement('select');
                    selTipo.style.cssText = 'font-size:10px;font-weight:700;color:#38bdf8;background:#1e293b;border:1px solid #0284c7;padding:3px 5px;border-radius:4px;';
                    ['CSS', 'XPATH'].forEach((tp) => {
                        const op = document.createElement('option');
                        op.value = tp;
                        op.textContent = tp;
                        if (String(reg.tipoSeletor || 'CSS').toUpperCase() === tp) op.selected = true;
                        selTipo.appendChild(op);
                    });
                    selTipo.addEventListener('change', () => { reg.tipoSeletor = selTipo.value; });

                    const inpExpr = document.createElement('input');
                    inpExpr.type = 'text';
                    inpExpr.value = reg.expressao || '';
                    inpExpr.placeholder = 'Seletor CSS ou XPath do elemento';
                    inpExpr.style.cssText = 'flex:2 1 190px;font-family:monospace;font-size:11px;padding:4px 7px;background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;';
                    inpExpr.addEventListener('change', () => {
                        const v = this.#deps.normalizarExpressaoAtributo(inpExpr.value, selTipo.value);
                        const ok = this.#deps.validarExpressaoSeletor(v, selTipo.value);
                        inpExpr.style.borderColor = ok ? '#475569' : '#ef4444';
                        if (ok) { inpExpr.value = v; reg.expressao = v; }
                    });
                    inpExpr.addEventListener('input', () => { reg.expressao = inpExpr.value.trim(); });

                    const selEst = document.createElement('select');
                    selEst.style.cssText = 'flex:1 1 170px;font-size:11px;padding:4px 6px;background:#1e293b;color:#e9d5ff;border:1px solid #7e22ce;border-radius:4px;';
                    this.#estado.estilos.forEach((es) => {
                        const op = document.createElement('option');
                        op.value = es.id;
                        op.textContent = es.nome || es.id;
                        if (reg.estiloId === es.id) op.selected = true;
                        selEst.appendChild(op);
                    });
                    selEst.addEventListener('change', () => { reg.estiloId = selEst.value; });

                    const inpUrlSub = document.createElement('input');
                    inpUrlSub.type = 'text';
                    inpUrlSub.value = (Array.isArray(reg.urlsEspecificas) ? reg.urlsEspecificas : []).join(', ');
                    inpUrlSub.placeholder = 'Sub-URLs (vazio = todas do tema)';
                    inpUrlSub.style.cssText = 'flex:1 1 130px;font-family:monospace;font-size:10.5px;padding:4px 6px;background:#1e293b;color:#7dd3fc;border:1px solid #334155;border-radius:4px;';
                    inpUrlSub.addEventListener('input', () => {
                        reg.urlsEspecificas = inpUrlSub.value.split(',').map((u) => u.trim()).filter(Boolean);
                    });

                    const inpObs = document.createElement('input');
                    inpObs.type = 'text';
                    inpObs.value = reg.observacao || '';
                    inpObs.placeholder = 'Descrição da regra';
                    inpObs.style.cssText = 'flex:1 1 130px;font-size:11px;padding:4px 6px;background:#1e293b;color:#cbd5e1;border:1px solid #334155;border-radius:4px;';
                    inpObs.addEventListener('input', () => { reg.observacao = inpObs.value; });

                    const chkReg = document.createElement('input');
                    chkReg.type = 'checkbox';
                    chkReg.checked = reg.ativo !== false;
                    chkReg.title = 'Regra ativa';
                    chkReg.addEventListener('change', () => { reg.ativo = chkReg.checked; });

                    const btnRemReg = criarBtn('✕', '#ef4444', '#f87171', () => {
                        tema.regras.splice(idxReg, 1);
                        this.#montarDom(container);
                    });

                    ln.append(selTipo, inpExpr, selEst, inpUrlSub, inpObs, chkReg, btnRemReg);
                    listaRegrasWrap.appendChild(ln);
                });
                corpoTema.appendChild(listaRegrasWrap);
                cardTema.appendChild(corpoTema);
                container.appendChild(cardTema);
            });
        }

        /* Método privado: exportar Estilos Temas */
        async #exportarEstilosTemas() {
            const payload = { estilos: this.#estado.estilos, temas: this.#estado.temas };
            const jsonPuro = JSON.stringify(payload, null, 2);
            const verAt = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') ? String((chrome.runtime.getManifest() || {}).version || '0.0.0') : '0.0.0';
            const dtIso = new Date().toISOString();
            const hlp = (typeof self !== 'undefined' && self.JusGovConfigHelpers) ? self.JusGovConfigHelpers : null;
            const txtJson = (hlp && typeof hlp.gerarCabecalhoPadraoArquivo === 'function')
                ? (hlp.gerarCabecalhoPadraoArquivo({ tipoComentario: 'json', modulo: 'Estilos e Temas', origem: 'estilos_temas', versaoAddon: verAt, dataExportacao: dtIso, conteudo: jsonPuro }).cabecalho + '\n' + jsonPuro + '\n')
                : jsonPuro;
            const mdPuro = `# JusGovBR - Estilos e Temas Personalizados\n\n\`\`\`json\n${jsonPuro}\n\`\`\`\n`;
            const txtMd = (hlp && typeof hlp.gerarCabecalhoPadraoArquivo === 'function')
                ? (hlp.gerarCabecalhoPadraoArquivo({ tipoComentario: 'md', modulo: 'Estilos e Temas', origem: 'estilos_temas', versaoAddon: verAt, dataExportacao: dtIso, conteudo: mdPuro }).cabecalho + '\n' + mdPuro)
                : mdPuro;
            let extSalva = 'json';
            if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
                try {
                    const handle = await window.showSaveFilePicker({
                        suggestedName: 'jusgovbr-estilos-temas.json',
                        types: [
                            { description: 'Configuração JSON (.json)', accept: { 'application/json': ['.json'] } },
                            { description: 'Markdown com JSON (.md)', accept: { 'text/markdown': ['.md'] } }
                        ]
                    });
                    const usarMd = String((handle && handle.name) || '').toLowerCase().endsWith('.md');
                    extSalva = usarMd ? 'md' : 'json';
                    const w = await handle.createWritable();
                    await w.write(usarMd ? txtMd : txtJson);
                    await w.close();
                    this.#deps.exibirToast(`Estilos e Temas exportados em .${extSalva}!`);
                    return;
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                }
            }
            const blob = new Blob([txtJson], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'jusgovbr-estilos-temas.json';
            (document.documentElement || document.body).appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            this.#deps.exibirToast('Estilos e Temas exportados em .json!');
        }
    }

    Object.freeze(OptionsEstilosTemas.prototype);
    return Object.freeze(OptionsEstilosTemas);
}));

/* === SEÇÃO RESERVADA: ERROS, ABORTS E SINALIZAÇÃO ATIVA (WATCHDOG & HEALTH - ADR-121 / ADR-126) === */
(function (rootRes) {
    'use strict';
    try {
        if (!rootRes || typeof rootRes !== 'object') return;
        const MOD_ID = "options_estilos_temas";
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
                /* ADR-126: Direto-First no Comunicador Local (zero latência no mesmo processo) + IPC como Failback/Cross-Contexto */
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
            origem: "src/mod-XPath/options-estilos-temas.js",
            reportarErro: (err, ctx) => _despacharSinal(false, 'BUG_INTERNO_MODULO', (err && err.message) || err, ctx),
            reportarAbort: (motivo, ctx) => _despacharSinal(true, 'MODULO_ABORT', motivo, ctx),
            enviarComunicacao: _enviarComunicacaoModulo
        });
    } catch (_) { }
}(typeof self !== 'undefined' ? self : this));
