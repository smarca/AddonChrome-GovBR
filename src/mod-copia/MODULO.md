<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Cópia e Seleção Inteligente
- Origem: src/mod-copia/MODULO.md
- Hash: 241394acbd97cee69433ba8a20be69ac
- Sign: 745723e8c1cac365284c096c4c4781f356b552ff370446654d00e00d60cdef8c
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-copia

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Motor de selecao e copia inteligente em 5 degraus, acumulador, filtros HTML/texto, marcadores visuais e conferencia documental.

## Inventario Real de Arquivos (41)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `ajuda.html` | 647 | Fragmento de Central de Ajuda do módulo Seleção e Cópia Inteligente (6 Estágios e Catálogo) |
| `copia-acumulador.js` | 670 | GerenciadorAcumulador (window.JusGovAcumulador) |
| `copia-acumulador-tabela.js` | 364 | CopiaAcumuladorTabela (self.JusGovCopiaAcumuladorTabela) extends BaseModulo |
| `copia-aviso-auditoria.js` | 507 | CopiaAvisoAuditoria (self.JusGovCopiaAvisoAuditoria) extends BaseModulo |
| `copia-aviso-flutuante.js` | 745 | MotorValidacao (window.JusGovAvisoFlutuante) |
| `copia-aviso-render.js` | 757 | CopiaAvisoRender (self.JusGovCopiaAvisoRender) extends BaseModulo |
| `copia-clipboard.js` | 715 | GerenciadorClipboardInterno (window.JusGovClipboardInterno) |
| `copia-comportamento-dom.js` | 778 | ClassificadorComportamentoDOM (window.JusGovComportamentoDOM) |
| `copia-comportamento-links.js` | 569 | CopiaComportamentoLinks (self.JusGovCopiaComportamentoLinks) extends BaseModulo |
| `copia-copiar.js` | 612 | GerenciadorCopia (window.JusGovGerenciadorCopia) |
| `copia-copiar-nativo.js` | 463 | CopiaCopiarNativo (self.JusGovCopiaCopiarNativo) extends BaseModulo |
| `copia-dom.js` | 309 | CopiaDomListeners (window.JusGovCopiaDomListeners) |
| `copia-estagio1.js` | 263 | EstagioUnidadeAtomica (window.JusGovEstagioUnidadeAtomica) |
| `copia-estagio2.js` | 712 | EstagioExpressoes (window.JusGovEstagioExpressoes) |
| `copia-estagio3.js` | 354 | EstagioSentencas (window.JusGovEstagioSentencas) |
| `copia-estagio4.js` | 392 | EstagioDelimitadores (window.JusGovEstagioDelimitadores) |
| `copia-estagio5.js` | 343 | EstagioParagrafos (window.JusGovEstagioParagrafos) |
| `copia-estagio6.js` | 269 | EstagioTabelas (window.JusGovEstagioTabelas) |
| `copia-filtros.js` | 276 | FiltrosHtml (window.JusGovFiltrosHtml) |
| `copia-filtros-html.js` | 749 | FiltrosHtmlProgressivos (window.JusGovFiltrosHtmlProgressivos) |
| `copia-filtros-html-basico.js` | 439 | CopiaFiltrosHtmlBasico (self.JusGovCopiaFiltrosHtmlBasico) extends BaseModulo |
| `copia-filtros-html-niveis.js` | 706 | CopiaFiltrosHtmlNiveis (self.JusGovCopiaFiltrosHtmlNiveis) extends BaseModulo |
| `copia-geometria.js` | 641 | GeometriaDOM (window.JusGovGeometriaDOM) |
| `copia-minutas.js` | 404 | PlaceholdersMinutas (window.JusGovPlaceholdersMinutas) |
| `copia-monitor-dom.js` | 565 | MonitoramentoDomCopia (window.JusGovMonitoramentoDomCopia) |
| `copia-politica-selecao.js` | 425 | CopiaPoliticaSelecao (window.JusGovCopiaPoliticaSelecao) |
| `copia-progressao.js` | 666 | ProgressaoAtalhosSelecao (window.JusGovProgressaoAtalhosSelecao) |
| `copia-protecao-main.js` | 510 | - |
| `copia-selecionar.js` | 3887 | - |
| `copia-synccfg.js` | 336 | CopiaSyncCfg (window.JusGovCopiaSyncCfg) |
| `copia-teclado.js` | 415 | CopiaControladorTeclado (window.JusGovCopiaTeclado) |
| `copia-validadores.js` | 418 | ValidadoresForenses (window.JusGovValidadoresForenses) |
| `copia-visual.js` | 547 | FeedbackVisual (window.JusGovFeedbackVisual) |
| `copia-visual-flash.js` | 616 | CopiaVisualFlash (self.JusGovCopiaVisualFlash) extends BaseModulo |
| `copia-visual-marcadores.js` | 732 | CopiaVisualMarcadores (self.JusGovCopiaVisualMarcadores) extends BaseModulo |
| `debug.html` | 630 | Fragmento de Debug e Laboratório Interativo do módulo Cópia Inteligente |
| `lib-copia-filtros-texto.js` | 327 | FiltrosTextoCopia (window.JusGovFiltrosTextoCopia) |
| `lib-copia-padroes.js` | 302 | PadroesReconhecidosCopia (window.JusGovPadroesCopia) |
| `mod-copia.js` | 449 | ModuloCopia (window.JusGovModuloCopia) |
| `opcoes.html` | 291 | Fragmento de Opções do módulo Seleção e Cópia Inteligente |
| `popup.html` | 51 | Fragmento do Minipopup do módulo Seleção e Cópia Inteligente |

## Regra Invariante de Ciclo Anti-Estagnação (`RN-SELECAO-CICLO` / `ADR-038`)
- Ao selecionar em seguida sobre o mesmo ponto ou seleção ativa, **nunca** permanecer com a mesma seleção: expandir por todos os degraus distintos (sub-segmento, palavra, bloco CPF/data, negrito/itálico/sublinhado, delimitadores, frase, sentença, parágrafo) e contrair ciclicamente (`copia-progressao.js#resolverProximoDegrauCiclico`).
