<!-- ============================================================================
- Addon Chrome: JusGovBR - Seleção/Cópia Inteligente
- Autor/Contato: smarca@gmail.com
- Módulo: Biblioteca de Configuração e Perfis
- Origem: src/lib-config/MODULO.md
- Hash: dc79adaa86e71275d7a49e61aa6cb297
- Sign: 98091799b88c0365745d6b555fe3cf18dea3d7bf0f5d6e47cf1c1ffe03ea8ff5
- ============================================================================ -->

# MODULO / BIBLIOTECA: src/lib-config

> Documentacao tatica/operacional local (estritamente **as-built**, refletindo apenas o codigo existente nesta pasta). Regras estrategicas e backlog global residem em `docs/`.

## Finalidade
Gerenciamento de configuracoes, perfis de uso, sincronizacao nuvem, exportacao/importacao com hash e icone/menus.

## Inventario Real de Arquivos (6)
| Arquivo | Linhas | Exportacao / Papel |
| :--- | ---: | :--- |
| `lib-config.js` | 690 | JusGovConfiguracoes (self.JusGovConfiguracoes / window.JusGovConfiguracoes) |
| `lib-config-exportacao.js` | 682 | LibConfigExportacao (self.JusGovLibConfigExportacao) extends BaseModulo |
| `lib-config-helpers.js` | 682 | - |
| `lib-config-icone.js` | 593 | LibConfigIcone (self.JusGovLibConfigIcone) extends BaseModulo |
| `lib-config-perfis.js` | 728 | LibConfigPerfis (self.JusGovLibConfigPerfis) extends BaseModulo |
| `lib-config-presenca.js` | 566 | LibConfigPresenca (self.JusGovLibConfigPresenca) extends BaseModulo |
