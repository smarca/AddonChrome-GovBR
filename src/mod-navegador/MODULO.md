<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Gerenciador de Guias e Navegador
- Origem: src/mod-navegador/MODULO.md
- Hash: 48644678185e46c39eef01533be92910
- Sign: d133f9b42730ce5c50af5101c421d06028b594d6af34ed526e3450ded47be410
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/mod-navegador

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Gerenciamento de guias e janelas (anti-duplicacao, ordenacao, grupos, historico recente, janela unica e sub-origens da aba sob demanda).

## Inventario Real de Arquivos (12)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `mod-navegador.js` | 737 | ModuloNavegador (self.JusGovModuloNavegador) |
| `navegador-acoes-abas.js` | 294 | NavegadorAcoesAbas (self.JusGovNavegadorAcoesAbas) extends BaseModulo |
| `navegador-anti-duplicacao.js` | 891 | GerenciadorAntiDuplicacao (self.JusGovGerenciadorAntiDuplicacao) |
| `navegador-descarte.js` | 276 | GerenciadorDescarteGuias (self.JusGovGerenciadorDescarteGuias) |
| `navegador-historico-abas.js` | 324 | NavegadorHistoricoAbas (self.JusGovNavegadorHistoricoAbas) extends BaseModulo |
| `navegador-janela-unica.js` | 334 | GerenciadorJanelaUnica (self.JusGovGerenciadorJanelaUnica) |
| `navegador-ordenacao.js` | 753 | GerenciadorOrdenacaoGuias (self.JusGovGerenciadorOrdenacaoGuias) |
| `navegador-ordenacao-dominios.js` | 408 | NavegadorOrdenacaoDominios (self.JusGovNavegadorOrdenacaoDominios) extends BaseModulo |
| `navegador-ordenacao-grupos.js` | 743 | NavegadorOrdenacaoGrupos (self.JusGovNavegadorOrdenacaoGrupos) extends BaseModulo |
| `navegador-origens-aba.js` | 316 | JusGovNavegadorOrigensAba (self.JusGovNavegadorOrigensAba / window.JusGovNavegadorOrigensAba) |
| `navegador-urls-normalizacao.js` | 264 | NavegadorUrlsNormalizacao (self.JusGovNavegadorUrlsNormalizacao) extends BaseModulo |
| `opcoes.html` | 234 | Fragmento de Opções do módulo Gerenciamento de Guias e Janelas |
