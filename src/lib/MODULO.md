<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca Core
- Origem: src/lib/MODULO.md
- Hash: c11a3202a6c37b09e78fe1ac2dba8d98
- Sign: 9fb0564c494a6ceb4e8ef52c2b376fae7204ae75cd67ecdbca62e148d4e0af5d
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Bibliotecas transversais compartilhadas (BaseModulo, injecao MV3, escopo URL, montador de UI, temas, componentes top-layer e toasts).

## Inventario Real de Arquivos (23)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-base-modulo.js` | 751 | Biblioteca Core |
| `lib-block-addon.js` | 286 | JusGovBlockAddon (self.JusGovBlockAddon / window.JusGovBlockAddon) |
| `lib-comunicador.js` | 714 | root.JusGovComunicador |
| `lib-infra-nativa.js` | 531 | JusGovInfraNativa (MessagePort, BroadcastChannel, Web Locks, IDB+Gzip, Session Anti-Kill - ADR-140) |
| `lib-container-modulo.js` | 800 | ContainerModulo / BrokerContainers + Sobrevida Dinamica (ARQ-133 / ADR-137 / ADR-138) |
| `lib-nucleo-worker.js` | 624 | NucleoWorkerEngine - Dedicated Web Worker Obrigatorio do Nucleo (ADR-138) |
| `lib-worker-nucleo-host.js` | 481 | WorkerNucleoHost - Gerenciador do Web Worker + Auto-Restart (ADR-138) |
| `lib-concorrencia-assincrona.js` | 540 | Primitivas reutilizáveis de concorrência assíncrona em raias paralelas, |
| `lib-escopo-url.js` | 372 | GerenciadorEscopoUrl (self.JusGovLibEscopoUrl / window.JusGovLibEscopoUrl) |
| `lib-geradores.js` | 668 | JusGovGeradores (self.JusGovGeradores / window.JusGovGeradores) |
| `lib-injecao.js` | 865 | JusGovInjecaoScripts (self.JusGovInjecaoScripts / window.JusGovInjecaoScripts) |
| `lib-interface-usuario.js` | 817 | root.JusGovInterfaceUsuario |
| `lib-montador-ui.js` | 502 | MontadorUI (self.JusGovMontadorUI) extends BaseModulo + helper self.JusGovAguardarMontagemUI(fn) |
| `lib-offscreen.js` | 450 | JusGovOffscreenManager (self.JusGovOffscreenManager) extends BaseModulo |
| `lib-registro-modulos.js` | 248 | JusGovRegistroModulos (self.JusGovRegistroModulos) |
| `lib-sessao-temp.js` | 316 | Repositório único e centralizado para todos os dados temporários válidos |
| `lib-ui-ancorado.js` | 501 | GerenciadorUiAncorado (self.JusGovLibUiAncorado / window.JusGovLibUiAncorado) |
| `lib-ui-autoaprendizado.js` | 385 | JusGovUiAutoAprendizado (UMD/IIFE) |
| `lib-ui-componentes.js` | 315 | JusGovLibUiComponentes (self.JusGovLibUiComponentes / window.JusGovLibUiComponentes) |
| `lib-ui-sync-cliente.js` | 403 | JusGovUiSyncCliente (self.JusGovUiSyncCliente) |
| `lib-ui-tela.js` | 525 | GerenciadorUiTela (self.JusGovLibUiTela / window.JusGovLibUiTela) |
| `lib-ui-tema.js` | 307 | JusGovLibUiTema (self.JusGovLibUiTema / window.JusGovLibUiTema) |
| `lib-urls.js` | 304 | JusGovUrls (self.JusGovUrls / window.JusGovUrls) |
