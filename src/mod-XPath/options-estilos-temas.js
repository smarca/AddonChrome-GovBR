/* ==========================================================================
 * ARQUIVO: src/mod-XPath/options-estilos-temas.js
 * PROJETO: JusGovBR - Seleção/Cópia Inteligente
 * AUTOR/CONTATO: smarca@gmail.com
 *
 * MÓDULO: Painel de Opções - Estilos Reutilizáveis e Temas Personalizados
 *
 * @MAPA-IA:
 * - Arquivo: src/mod-XPath/options-estilos-temas.js
 * - Classe Exportada: OptionsEstilosTemas (self.JusGovOptionsEstilosTemas) extends BaseModulo
 * - Métodos Públicos: inicializar(deps), renderizarPainel(container)
 * - Dependências: JusGovModEstilosTemas (src/mod/mod-estilos-temas.js) e lib-seletor (captura em guia)
 * - Regras / Seções: ENG-00 (SRP <= 500 linhas), ENG-06 (Zero CSS/dados hardcoded no JS)
 * ========================================================================== */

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

    class OptionsEstilosTemas extends Base {
        #motor = null;
        #estado = { estilos: [], temas: [] };
        #containerAtivo = null;
        #listenerCapturaRegistrado = false;
        #deps = {
            exibirToast: () => { },
            validarExpressaoSeletor: () => true,
            normalizarExpressaoAtributo: (v) => v
        };

        constructor() {
            super('OptionsEstilosTemas');
        }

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
                        id: 'reg_tema_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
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

        async #salvarERerenderizar(msgToast = '') {
            if (this.#motor) {
                await this.#motor.salvarEstadoUsuario(this.#estado);
            }
            if (msgToast) this.#deps.exibirToast(msgToast);
            if (this.#containerAtivo && this.#containerAtivo.isConnected) {
                this.#montarDom(this.#containerAtivo);
            }
        }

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

        #iniciarCapturaParaTema(temaId) {
            if (typeof chrome === 'undefined' || !chrome.tabs || typeof chrome.tabs.query !== 'function') return;
            chrome.tabs.query({}, (abasBrutas) => {
                const abas = (abasBrutas || []).filter((a) => a && a.id && /^https?:\/\//i.test(String(a.url || '')));
                if (abas.length === 0) {
                    this.#deps.exibirToast('Abra uma guia web (http/https) para selecionar o elemento.');
                    return;
                }
                const alvo = abas.find((a) => !a.active) || abas[0];
                chrome.tabs.update(alvo.id, { active: true }, () => {
                    if (alvo.windowId && chrome.windows) chrome.windows.update(alvo.windowId, { focused: true }).catch(() => { });
                    chrome.tabs.sendMessage(alvo.id, {
                        acao: 'JUSGOV_INICIAR_CAPTURA_OBJETO',
                        modoDestino: 'estilo_tema',
                        contextoId: temaId,
                        temaId
                    }, () => {
                        if (chrome.runtime) void chrome.runtime.lastError;
                    });
                });
            });
        }

        #montarDom(container) {
            container.replaceChildren();

            const barraTopo = document.createElement('div');
            barraTopo.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;background:#0f172a;border:1px solid #334155;border-radius:6px;flex-wrap:wrap;';

            const resumo = document.createElement('span');
            resumo.style.cssText = 'font-size:11.5px;color:#cbd5e1;';
            resumo.textContent = `Temas configurados: ${this.#estado.temas.length} | Estilos reutilizáveis: ${this.#estado.estilos.length} (use "//dominio/*" para associar domínios independente de http/https).`;

            const acoesTopo = document.createElement('div');
            acoesTopo.style.cssText = 'display:inline-flex;gap:6px;flex-wrap:wrap;';

            const criarBtn = (txt, corBorda, corTxt, aoClicar) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'btn btn-secundario';
                b.style.cssText = `font-size:11px;padding:4px 9px;border-color:${corBorda};color:${corTxt};`;
                b.textContent = txt;
                b.addEventListener('click', aoClicar);
                return b;
            };

            acoesTopo.append(
                criarBtn('➕ Novo Tema', '#38bdf8', '#7dd3fc', () => {
                    const idPadraoEst = (this.#estado.estilos[0] && this.#estado.estilos[0].id) || 'est_minimizar_modal';
                    this.#estado.temas.unshift({
                        id: 'tema_usr_' + Date.now(),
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
                criarBtn('↺ Restaurar Temas Padrão', '#f59e0b', '#fcd34d', async () => {
                    await this.#motor.restaurarPadroesFabrica();
                    await this.renderizarPainel(container);
                    this.#deps.exibirToast('Temas e estilos restaurados aos padrões de fábrica.');
                }),
                criarBtn('💾 Salvar Temas e Estilos', '#10b981', '#6ee7b7', () => {
                    this.#salvarERerenderizar('Estilos e Temas Personalizados salvos!');
                })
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

            // Lista de Temas
            this.#estado.temas.forEach((tema, idxTema) => {
                const cardTema = document.createElement('div');
                cardTema.style.cssText = 'border:1px solid #334155;border-radius:8px;background:#1e293b;padding:10px 12px;display:flex;flex-direction:column;gap:8px;';

                const cabTema = document.createElement('div');
                cabTema.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

                const chkTema = document.createElement('input');
                chkTema.type = 'checkbox';
                chkTema.checked = tema.ativo !== false;
                chkTema.title = 'Ativar ou desativar este tema';
                chkTema.addEventListener('change', () => {
                    tema.ativo = chkTema.checked;
                    this.#salvarERerenderizar(`${chkTema.checked ? '✅ Tema ativado' : '⏸️ Tema desativado'}: ${tema.nome}`);
                });

                const inpNomeTema = document.createElement('input');
                inpNomeTema.type = 'text';
                inpNomeTema.value = tema.nome || '';
                inpNomeTema.placeholder = 'Nome do Tema';
                inpNomeTema.style.cssText = 'flex:1 1 240px;padding:4px 8px;font-size:12px;font-weight:700;background:#0f172a;color:#38bdf8;border:1px solid #475569;border-radius:5px;';
                inpNomeTema.addEventListener('input', () => { tema.nome = inpNomeTema.value; });

                const inpUrlsTema = document.createElement('input');
                inpUrlsTema.type = 'text';
                inpUrlsTema.value = (Array.isArray(tema.urlsAplicaveis) ? tema.urlsAplicaveis : ['*']).join(', ');
                inpUrlsTema.placeholder = 'URLs / Domínios (ex.: //*.jus.br/*, //portal.empresa.com/* ou *)';
                inpUrlsTema.title = 'Domínios e URLs associados ao tema separados por vírgula';
                inpUrlsTema.style.cssText = 'flex:1.4 1 260px;padding:4px 8px;font-size:11px;font-family:monospace;background:#0f172a;color:#7dd3fc;border:1px solid #334155;border-radius:5px;';
                inpUrlsTema.addEventListener('input', () => {
                    const arr = inpUrlsTema.value.split(',').map((u) => u.trim()).filter(Boolean);
                    tema.urlsAplicaveis = arr.length > 0 ? arr : ['*'];
                });

                const btnCapTema = criarBtn('🎯 Capturar da Guia', '#0284c7', '#38bdf8', () => {
                    this.#motor.salvarEstadoUsuario(this.#estado).then(() => this.#iniciarCapturaParaTema(tema.id));
                });
                btnCapTema.title = 'Selecionar elemento na página usando a biblioteca Seletor de Objetos da Página (CSS/XPath)';

                const btnNovaRegra = criarBtn('➕ Regra', '#334155', '#e2e8f0', () => {
                    if (!Array.isArray(tema.regras)) tema.regras = [];
                    tema.regras.push({
                        id: 'reg_usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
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
                    this.#estado.temas.splice(idxTema, 1);
                    this.#montarDom(container);
                });
                btnDelTema.title = 'Excluir tema';

                cabTema.append(chkTema, inpNomeTema, inpUrlsTema, btnCapTema, btnNovaRegra, btnDelTema);
                cardTema.appendChild(cabTema);

                if (tema.descricao) {
                    const subDesc = document.createElement('div');
                    subDesc.style.cssText = 'font-size:11px;color:#94a3b8;';
                    subDesc.textContent = tema.descricao;
                    cardTema.appendChild(subDesc);
                }

                const listaRegrasWrap = document.createElement('div');
                listaRegrasWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;';
                (Array.isArray(tema.regras) ? tema.regras : []).forEach((reg, idxReg) => {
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
                cardTema.appendChild(listaRegrasWrap);
                container.appendChild(cardTema);
            });
        }
    }

    Object.freeze(OptionsEstilosTemas.prototype);
    return Object.freeze(OptionsEstilosTemas);
}));